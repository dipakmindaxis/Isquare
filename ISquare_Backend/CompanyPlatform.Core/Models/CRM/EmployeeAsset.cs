using CompanyPlatform.Core.Models.CRM.Employee;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace CompanyPlatform.Core.Models.CRM
{
    [Table("tbl_EmployeeAsset")]
    public class EmployeeAsset
    {
        [Key]
        public int EmployeeAssetID { get; set; }

        [Required]
        public int EmployeeID { get; set; }

        [ForeignKey(nameof(EmployeeID))]
        public virtual Employee.Employee Employee { get; set; }

        [Required]
        public int AssetID { get; set; }

        [ForeignKey(nameof(AssetID))]
        public virtual AssetMaster Asset { get; set; }

        // Date when asset is assigned
        [Required]
        [Column(TypeName = "date")]
        public DateTime AllocationDate { get; set; }

        // Optional expected return date
        [Column(TypeName = "date")]
        public DateTime? ExpectedReturnDate { get; set; }

        // Filled when asset is physically returned
        [Column(TypeName = "date")]
        public DateTime? ReturnedDate { get; set; }

        // Filled when active allocation is closed as Lost (no physical return)
        [Column(TypeName = "date")]
        public DateTime? ClosureDate { get; set; }

        [Required]
        [MaxLength(30)]
        public string AllocationStatus { get; set; } = "Allocated";
        /*
            Allocated
            Returned
            Lost
        */

        [MaxLength(50)]
        public string? ReturnCondition { get; set; }
        /*
            Good
            Damaged
            Lost
        */

        [Column(TypeName = "nvarchar(max)")]
        public string? Remarks { get; set; }

        [Column(TypeName = "nvarchar(max)")]
        public string? ReturnRemarks { get; set; }

        [MaxLength(1000)]
        public string? LossReason { get; set; }

        [MaxLength(450)]
        public string? AssignedByUserId { get; set; }

        public int? AssignedByEmployeeId { get; set; }

        [MaxLength(150)]
        public string? AssignedByName { get; set; }

        [MaxLength(450)]
        public string? ReturnedByUserId { get; set; }

        public int? ReturnedByEmployeeId { get; set; }

        [MaxLength(150)]
        public string? ReturnedByName { get; set; }

        [DefaultValue(false)]
        public bool IsDeleted { get; set; }

        public DateTime CreatedDate { get; set; } = DateTime.Now;

        public DateTime? UpdatedDate { get; set; }

        [Timestamp]
        public byte[]? RowVersion { get; set; }

    }
}
