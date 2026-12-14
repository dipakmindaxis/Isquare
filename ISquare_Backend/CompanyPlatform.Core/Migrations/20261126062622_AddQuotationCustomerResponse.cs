using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CompanyPlatform.Core.Migrations
{
    /// <inheritdoc />
    public partial class AddQuotationCustomerResponse : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "tbl_QuotationCustomerResponse",
                columns: table => new
                {
                    QuotationCustomerResponseId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    QuotationId = table.Column<int>(type: "int", nullable: false),
                    CustomerEmail = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    PublicResponseId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    RevisionNumber = table.Column<int>(type: "int", nullable: false),
                    ResponseStatus = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    EmailSentAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ExpiresAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RespondedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CustomerRemarks = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: true),
                    IsRevoked = table.Column<bool>(type: "bit", nullable: false),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_tbl_QuotationCustomerResponse", x => x.QuotationCustomerResponseId);
                });

            migrationBuilder.CreateIndex(
                name: "IX_tbl_QuotationCustomerResponse_PublicResponseId",
                table: "tbl_QuotationCustomerResponse",
                column: "PublicResponseId",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_tbl_QuotationCustomerResponse_QuotationId",
                table: "tbl_QuotationCustomerResponse",
                column: "QuotationId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "tbl_QuotationCustomerResponse");
        }
    }
}
