using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using WhereToWork.API.Infrastructure;
using WhereToWork.API.JobSearch;
using WhereToWork.API.Mail;
using WhereToWork.Application;
using WhereToWork.Infrastructure;
using WhereToWork.Infrastructure.Persistence;
using WhereToWork.Infrastructure.Persistence.Seed;

const string WebClient = "web";

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.Configure<MailOptions>(builder.Configuration.GetSection(MailOptions.Section));
builder.Services.AddScoped<IApplicationMailer, ApplicationMailer>();
builder.Services.Configure<JobSearchOptions>(builder.Configuration.GetSection(JobSearchOptions.Section));
builder.Services.AddScoped<JobTracker>();
builder.Services.AddProblemDetails();
builder.Services.AddResponseCompression();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddHealthChecks().AddDbContextCheck<AppDbContext>();
builder.Services.AddSwaggerGen(o => o.SwaggerDoc("v1", new() { Title = "WhereToWork API", Version = "v1" }));
builder.Services.AddCors(o => o.AddPolicy(WebClient, p => p
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .AllowAnyHeader()
    .AllowAnyMethod()));

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors(WebClient);
app.UseResponseCompression();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}
else
{
    app.UseHttpsRedirection();
}

app.MapControllers();
app.MapHealthChecks("/health");

// Migrations and data run on startup only where a setting asks for it. Production never adds demo data.
if (app.Configuration.GetValue<bool>("Database:MigrateOnStartup"))
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    if (app.Configuration.GetValue<bool>("Database:SeedDemoData"))
        await scope.ServiceProvider.GetRequiredService<DemoDataSeeder>().SeedAsync();
    if (app.Configuration.GetValue<bool>("Database:ImportPlaces"))
        await scope.ServiceProvider.GetRequiredService<PlacesImporter>().ImportAsync();
}

await app.RunAsync();

public partial class Program;
