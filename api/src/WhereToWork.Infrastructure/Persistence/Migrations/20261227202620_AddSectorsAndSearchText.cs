using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace WhereToWork.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSectorsAndSearchText : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "SearchText",
                table: "Districts",
                type: "nvarchar(210)",
                maxLength: 210,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<Guid>(
                name: "ParentId",
                table: "CompanyCategories",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SearchText",
                table: "CompanyCategories",
                type: "nvarchar(210)",
                maxLength: 210,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "SearchText",
                table: "Companies",
                type: "nvarchar(1300)",
                maxLength: 1300,
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateIndex(
                name: "IX_CompanyCategories_ParentId",
                table: "CompanyCategories",
                column: "ParentId");

            migrationBuilder.AddForeignKey(
                name: "FK_CompanyCategories_CompanyCategories_ParentId",
                table: "CompanyCategories",
                column: "ParentId",
                principalTable: "CompanyCategories",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CompanyCategories_CompanyCategories_ParentId",
                table: "CompanyCategories");

            migrationBuilder.DropIndex(
                name: "IX_CompanyCategories_ParentId",
                table: "CompanyCategories");

            migrationBuilder.DropColumn(
                name: "SearchText",
                table: "Districts");

            migrationBuilder.DropColumn(
                name: "ParentId",
                table: "CompanyCategories");

            migrationBuilder.DropColumn(
                name: "SearchText",
                table: "CompanyCategories");

            migrationBuilder.DropColumn(
                name: "SearchText",
                table: "Companies");
        }
    }
}
