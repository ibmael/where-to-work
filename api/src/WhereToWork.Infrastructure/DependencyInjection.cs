using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using WhereToWork.Application.Companies;
using WhereToWork.Infrastructure.Persistence;
using WhereToWork.Infrastructure.Persistence.Repositories;
using WhereToWork.Infrastructure.Persistence.Seed;

namespace WhereToWork.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddSingleton(TimeProvider.System);
        // Read when the context is first built, so a missing value fails with a clear message
        // and tests can supply their own.
        services.AddDbContext<AppDbContext>((_, options) =>
        {
            var connectionString = configuration.GetConnectionString("Default");
            if (string.IsNullOrWhiteSpace(connectionString))
                throw new InvalidOperationException("Set the ConnectionStrings__Default environment variable.");
            options.UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure());
        });
        services.AddScoped<ICompanyRepository, CompanyRepository>();
        services.AddScoped<DemoDataSeeder>();
        services.AddScoped<PlacesImporter>();
        return services;
    }
}
