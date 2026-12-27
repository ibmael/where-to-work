using System.Net;
using System.Net.Mail;
using System.Text;
using Microsoft.Extensions.Options;

namespace WhereToWork.API.Mail;

public interface IApplicationMailer
{
    Task SendAsync(string to, string subject, string body, CancellationToken ct);
}

/// <summary>Sends one message with the CV attached. Gmail keeps its own copy under Sent.</summary>
internal sealed class ApplicationMailer(IOptionsSnapshot<MailOptions> options) : IApplicationMailer
{
    public async Task SendAsync(string to, string subject, string body, CancellationToken ct)
    {
        var mail = options.Value;
        using var message = new MailMessage(new MailAddress(mail.Address, mail.SenderName, Encoding.UTF8), new MailAddress(to))
        {
            Subject = subject,
            SubjectEncoding = Encoding.UTF8,
            Body = body,
            BodyEncoding = Encoding.UTF8
        };
        message.Attachments.Add(new Attachment(mail.CvPath, "application/pdf"));

        using var smtp = new SmtpClient(mail.Host, mail.Port)
        {
            // Only a test server on this computer may be used without encryption.
            EnableSsl = mail.Host is not ("127.0.0.1" or "localhost"),
            Credentials = new NetworkCredential(mail.Address, mail.AppPassword.Replace(" ", ""))
        };
        await smtp.SendMailAsync(message, ct);
    }
}
