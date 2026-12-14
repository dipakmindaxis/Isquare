using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CompanyPlatform.Core.Migrations
{
    /// <inheritdoc />
    public partial class AddQuotationDefaultCompanyFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ContactNumber1",
                table: "tbl_QuotationDefault",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ContactNumber2",
                table: "tbl_QuotationDefault",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Email",
                table: "tbl_QuotationDefault",
                type: "nvarchar(150)",
                maxLength: 150,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PANNumber",
                table: "tbl_QuotationDefault",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ContactNumber1",
                table: "tbl_QuotationDefault");

            migrationBuilder.DropColumn(
                name: "ContactNumber2",
                table: "tbl_QuotationDefault");

            migrationBuilder.DropColumn(
                name: "Email",
                table: "tbl_QuotationDefault");

            migrationBuilder.DropColumn(
                name: "PANNumber",
                table: "tbl_QuotationDefault");
        }
    }
}
