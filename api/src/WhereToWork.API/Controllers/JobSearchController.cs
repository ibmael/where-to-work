using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using WhereToWork.API.JobSearch;

namespace WhereToWork.API.Controllers;

public sealed record UpdateApplicationRequest(
    [Required, RegularExpression("Sent|Applied|Replied|Interview|Offer|Rejected|Bounced|Skipped")] string Status,
    [StringLength(500)] string? Reply,
    bool FollowedUp);

/// <summary>What the owner applied to, and the roles still open, from the job search folder on this computer.</summary>
[ApiController]
[OwnerOnly]
[Route("api/v1/job-search")]
[Produces("application/json")]
public sealed class JobSearchController(JobTracker tracker) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<JobSearchSnapshot>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public IActionResult Get() => tracker.Linked ? Ok(tracker.Read()) : NoContent();

    [HttpPatch("applications/{id}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public IActionResult Update(string id, UpdateApplicationRequest request)
    {
        if (!tracker.Linked) return NotFound();
        try
        {
            return tracker.Update(id, request.Status, request.Reply, request.FollowedUp)
                ? NoContent()
                : Problem(statusCode: StatusCodes.Status409Conflict, title: "The row changed since it was read.");
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return Problem(statusCode: StatusCodes.Status423Locked, title: "The tracker is open in another program.");
        }
    }
}
