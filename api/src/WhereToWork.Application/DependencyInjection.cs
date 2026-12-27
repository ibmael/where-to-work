using FluentValidation;
using Microsoft.Extensions.DependencyInjection;
using WhereToWork.Application.Companies;

namespace WhereToWork.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddValidatorsFromAssemblyContaining<CompanyListQueryValidator>();
        services.AddScoped<ICompanyService, CompanyService>();
        return services;
    }
}
