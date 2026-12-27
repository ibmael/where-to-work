namespace WhereToWork.API.Mail;

/// <summary>The owner's own mailbox. The address and app password live in user secrets, never in the repository.</summary>
public sealed class MailOptions
{
    public const string Section = "Mail";

    public string Host { get; set; } = "smtp.gmail.com";
    public int Port { get; set; } = 587;
    public string Address { get; set; } = "";
    public string AppPassword { get; set; } = "";
    public string SenderName { get; set; } = "";
    public string CvPath { get; set; } = "";

    public string? Missing =>
        Address.Length == 0 ? "address"
        : AppPassword.Length == 0 ? "appPassword"
        : !File.Exists(CvPath) ? "cv"
        : null;
}
