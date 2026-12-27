using System.ComponentModel.DataAnnotations;
using System.Net;
using System.Net.Mail;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.Extensions.Options;
using WhereToWork.API.JobSearch;
using WhereToWork.API.Mail;

namespace WhereToWork.API.Controllers;

public sealed record SenderDto(bool Ready, string? Missing, string? Address, string? CvFileName);

public sealed record SendApplicationRequest(
    [Required, EmailAddress, StringLength(254)] string To,
    [Required, StringLength(200), RegularExpression(@"[^\r\n]+")] string Subject,
    [Required, StringLength(5000)] string Body,
    [StringLength(200)] string? Company = null,
    bool Again = false);

/// <summary>Logged is null when no job search folder is linked, and false when the email left but its row could not be written.</summary>
public sealed record SentDto(bool? Logged);

/// <summary>Sends the owner's CV from the owner's mailbox, so it answers only on the owner's computer.</summary>
[ApiController]
[OwnerOnly]
[Route("api/v1/applications")]
[Produces("application/json")]
public sealed class ApplicationsController(
    IApplicationMailer mailer,
    IOptionsSnapshot<MailOptions> options,
    IConfiguration configuration,
    JobTracker tracker,
    ILogger<ApplicationsController> logger) : ControllerBase
{
    [HttpGet("sender")]
    public SenderDto Sender()
    {
        // Saving the mailbox does not always notify a running API, so read the settings again.
        (configuration as IConfigurationRoot)?.Reload();
        var mail = options.Value;
        return new(mail.Missing is null, mail.Missing, mail.Address.Length > 0 ? mail.Address : null,
            System.IO.File.Exists(mail.CvPath) ? Path.GetFileName(mail.CvPath) : null);
    }

    /// <summary>One message to one company. To write to several companies, the page sends one request each and waits in between.</summary>
    [HttpPost]
    [ProducesResponseType<SentDto>(StatusCodes.Status200OK)]
    public async Task<IActionResult> Send(SendApplicationRequest request, CancellationToken ct)
    {
        if (options.Value.Missing is { } missing)
            return Problem(statusCode: StatusCodes.Status409Conflict, title: "The mailbox is not set up.", detail: missing);
        if (!request.Again && tracker.Linked && tracker.WasContacted(request.To))
            return Problem(statusCode: StatusCodes.Status422UnprocessableEntity, title: "This address already had an email.");
        try
        {
            await mailer.SendAsync(request.To, request.Subject, request.Body, ct);
        }
        catch (SmtpException e)
        {
            logger.LogWarning("The mail server refused a message: {Status}", e.StatusCode);
            return Problem(statusCode: StatusCodes.Status502BadGateway, title: "The mail server refused the message.", detail: e.StatusCode.ToString());
        }
        return Ok(new SentDto(tracker.Linked ? Log(request) : null));
    }

    /// <summary>The email has already left, so a failure here is reported and never looks like a failed send.</summary>
    private bool Log(SendApplicationRequest request)
    {
        try
        {
            tracker.AddSent(request.Company ?? request.To.Split('@')[1], request.To, request.Subject, Path.GetFileName(options.Value.CvPath));
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            logger.LogWarning("An email was sent but the tracker could not be written: {Reason}", e.Message);
            return false;
        }
    }
}

/// <summary>
/// Refuses production, other computers and other websites. The last matters most: without it,
/// any page open in the same browser could post here and send mail as the owner.
/// </summary>
[AttributeUsage(AttributeTargets.Class)]
internal sealed class OwnerOnlyAttribute : Attribute, IResourceFilter
{
    public void OnResourceExecuting(ResourceExecutingContext context)
    {
        var http = context.HttpContext;
        var services = http.RequestServices;
        var origins = services.GetRequiredService<IConfiguration>().GetSection("Cors:Origins").Get<string[]>() ?? [];
        var allowed = !services.GetRequiredService<IHostEnvironment>().IsProduction()
            && (http.Connection.RemoteIpAddress is not { } address || IPAddress.IsLoopback(address))
            && origins.Contains(http.Request.Headers.Origin.ToString());
        if (!allowed) context.Result = new NotFoundResult();
    }

    public void OnResourceExecuted(ResourceExecutedContext context) { }
}
