using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CompanyPlatform.Core.Migrations
{
    /// <inheritdoc />
    public partial class AddQuotationStatusMaster : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "QuotationStatuses",
                columns: table => new
                {
                    QuotationStatusId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    QuotationStatusCode = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    QuotationStatusName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    QuotationStatusDescription = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    QuotationStatusSortOrder = table.Column<int>(type: "int", nullable: true),
                    QuotationStatusIsActive = table.Column<bool>(type: "bit", nullable: false),
                    QuotationStatusIsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    QuotationStatusCreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    QuotationStatusUpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_QuotationStatuses", x => x.QuotationStatusId);
                });

            migrationBuilder.CreateIndex(
                name: "IX_tbl_Quotation_QuotationNumber",
                table: "tbl_Quotation",
                column: "QuotationNumber",
                unique: true,
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_QuotationStatuses_QuotationStatusCode",
                table: "QuotationStatuses",
                column: "QuotationStatusCode",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "QuotationStatuses");

            migrationBuilder.DropIndex(
                name: "IX_tbl_Quotation_QuotationNumber",
                table: "tbl_Quotation");
        }
    }
}
