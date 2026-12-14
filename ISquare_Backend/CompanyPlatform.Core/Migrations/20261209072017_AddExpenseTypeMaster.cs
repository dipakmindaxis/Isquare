using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CompanyPlatform.Core.Migrations
{
    /// <inheritdoc />
    public partial class AddExpenseTypeMaster : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<DateTime>(
                name: "WarrantyExpiryDate",
                table: "tbl_AssetMaster",
                type: "date",
                nullable: true,
                oldClrType: typeof(DateTime),
                oldType: "datetime2",
                oldNullable: true);

            migrationBuilder.AlterColumn<DateTime>(
                name: "PurchaseDate",
                table: "tbl_AssetMaster",
                type: "date",
                nullable: true,
                oldClrType: typeof(DateTime),
                oldType: "datetime2",
                oldNullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NormalizedSerialNumber",
                table: "tbl_AssetMaster",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<byte[]>(
                name: "RowVersion",
                table: "tbl_AssetMaster",
                type: "rowversion",
                rowVersion: true,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "tbl_EmployeeAsset",
                columns: table => new
                {
                    EmployeeAssetID = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    EmployeeID = table.Column<int>(type: "int", nullable: false),
                    AssetID = table.Column<int>(type: "int", nullable: false),
                    AllocationDate = table.Column<DateTime>(type: "date", nullable: false),
                    ExpectedReturnDate = table.Column<DateTime>(type: "date", nullable: true),
                    ReturnedDate = table.Column<DateTime>(type: "date", nullable: true),
                    ClosureDate = table.Column<DateTime>(type: "date", nullable: true),
                    AllocationStatus = table.Column<string>(type: "nvarchar(30)", maxLength: 30, nullable: false),
                    ReturnCondition = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: true),
                    Remarks = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ReturnRemarks = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    LossReason = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                    AssignedByUserId = table.Column<string>(type: "nvarchar(450)", maxLength: 450, nullable: true),
                    AssignedByEmployeeId = table.Column<int>(type: "int", nullable: true),
                    AssignedByName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: true),
                    ReturnedByUserId = table.Column<string>(type: "nvarchar(450)", maxLength: 450, nullable: true),
                    ReturnedByEmployeeId = table.Column<int>(type: "int", nullable: true),
                    ReturnedByName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    CreatedDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_tbl_EmployeeAsset", x => x.EmployeeAssetID);
                    table.ForeignKey(
                        name: "FK_tbl_EmployeeAsset_tbl_AssetMaster_AssetID",
                        column: x => x.AssetID,
                        principalTable: "tbl_AssetMaster",
                        principalColumn: "AssetID",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_tbl_EmployeeAsset_tbl_Employee_EmployeeID",
                        column: x => x.EmployeeID,
                        principalTable: "tbl_Employee",
                        principalColumn: "ID",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "tbl_ExpenseTypes",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ExpenseTypeName = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                    CreatedDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_tbl_ExpenseTypes", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "tbl_OutdoorDuty",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    EmployeeID = table.Column<int>(type: "int", nullable: false),
                    FromDate = table.Column<DateTime>(type: "date", nullable: false),
                    ToDate = table.Column<DateTime>(type: "date", nullable: false),
                    TotalDays = table.Column<int>(type: "int", nullable: false),
                    Description = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                    AppliedDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                    ApproverID = table.Column<int>(type: "int", nullable: true),
                    ApproverUserId = table.Column<string>(type: "nvarchar(450)", maxLength: 450, nullable: true),
                    ApproverName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: true),
                    ApprovalDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ManagerRemarks = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false),
                    CreatedDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_tbl_OutdoorDuty", x => x.Id);
                    table.ForeignKey(
                        name: "FK_tbl_OutdoorDuty_tbl_Employee_ApproverID",
                        column: x => x.ApproverID,
                        principalTable: "tbl_Employee",
                        principalColumn: "ID");
                    table.ForeignKey(
                        name: "FK_tbl_OutdoorDuty_tbl_Employee_EmployeeID",
                        column: x => x.EmployeeID,
                        principalTable: "tbl_Employee",
                        principalColumn: "ID",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_tbl_EmployeeAsset_AssetID",
                table: "tbl_EmployeeAsset",
                column: "AssetID");

            migrationBuilder.CreateIndex(
                name: "IX_tbl_EmployeeAsset_EmployeeID",
                table: "tbl_EmployeeAsset",
                column: "EmployeeID");

            migrationBuilder.CreateIndex(
                name: "IX_tbl_OutdoorDuty_ApproverID",
                table: "tbl_OutdoorDuty",
                column: "ApproverID");

            migrationBuilder.CreateIndex(
                name: "IX_tbl_OutdoorDuty_EmployeeID",
                table: "tbl_OutdoorDuty",
                column: "EmployeeID");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "tbl_EmployeeAsset");

            migrationBuilder.DropTable(
                name: "tbl_ExpenseTypes");

            migrationBuilder.DropTable(
                name: "tbl_OutdoorDuty");

            migrationBuilder.DropColumn(
                name: "NormalizedSerialNumber",
                table: "tbl_AssetMaster");

            migrationBuilder.DropColumn(
                name: "RowVersion",
                table: "tbl_AssetMaster");

            migrationBuilder.AlterColumn<DateTime>(
                name: "WarrantyExpiryDate",
                table: "tbl_AssetMaster",
                type: "datetime2",
                nullable: true,
                oldClrType: typeof(DateTime),
                oldType: "date",
                oldNullable: true);

            migrationBuilder.AlterColumn<DateTime>(
                name: "PurchaseDate",
                table: "tbl_AssetMaster",
                type: "datetime2",
                nullable: true,
                oldClrType: typeof(DateTime),
                oldType: "date",
                oldNullable: true);
        }
    }
}
