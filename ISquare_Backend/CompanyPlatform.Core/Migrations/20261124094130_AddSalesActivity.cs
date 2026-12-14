using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CompanyPlatform.Core.Migrations
{
    /// <inheritdoc />
    public partial class AddSalesActivity : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "tbl_SalesActivity",
                columns: table => new
                {
                    ActivityId = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    ActivityCode = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CompanyId = table.Column<int>(type: "int", nullable: true),
                    CustomerName = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ContactPerson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ContactPhone = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ContactEmail = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    AssignedEmployeeId = table.Column<int>(type: "int", nullable: true),
                    AssignedEmployeeName = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    AssignedType = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    AssignedTeamId = table.Column<int>(type: "int", nullable: true),
                    AssignedTeamName = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ActivityType = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ActivitySubType = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ActivityDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ActivityTime = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    DurationMinutes = table.Column<int>(type: "int", nullable: true),
                    Status = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    StatusDescription = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Priority = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    PriorityId = table.Column<int>(type: "int", nullable: true),
                    Subject = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    DiscussionNotes = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Outcome = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Location = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    WorkLocationId = table.Column<int>(type: "int", nullable: true),
                    MeetingLink = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    MeetingType = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CallOutcome = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CallType = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ProductName = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    SampleQuantity = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    RelatedRecordType = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    RelatedRecordId = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    RelatedRecordCode = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    RelatedRecordTitle = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    EnquiryId = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    DocumentCategory = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    FollowUpDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    DueTime = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    NextActionDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    NextActionDetails = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    FollowUpStatus = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    FollowUpStatusId = table.Column<int>(type: "int", nullable: true),
                    FollowUpPriorityId = table.Column<int>(type: "int", nullable: true),
                    ReminderTitle = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ReminderDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    ReminderTime = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ReminderRemarks = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ReminderAssignedTo = table.Column<int>(type: "int", nullable: true),
                    ReminderPriorityId = table.Column<int>(type: "int", nullable: true),
                    ReminderStatusId = table.Column<int>(type: "int", nullable: true),
                    AttachmentsJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedBy = table.Column<int>(type: "int", nullable: true),
                    CreatedDate = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedBy = table.Column<int>(type: "int", nullable: true),
                    UpdatedDate = table.Column<DateTime>(type: "datetime2", nullable: true),
                    IsActive = table.Column<bool>(type: "bit", nullable: false),
                    IsDeleted = table.Column<bool>(type: "bit", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_tbl_SalesActivity", x => x.ActivityId);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "tbl_SalesActivity");
        }
    }
}
