using System;

namespace PayrollManagementAPI.DTO.IncomeTaxSlab
{
    public class IncomeTaxSlabDto
    {
        public int Id { get; set; }
        public decimal FromAmount { get; set; }
        public decimal? ToAmount { get; set; }
        public decimal Rate { get; set; }
        public DateTime CreatedDate { get; set; }
        public DateTime? UpdatedDate { get; set; }
        public string RowVersion { get; set; } = string.Empty;
    }
}

