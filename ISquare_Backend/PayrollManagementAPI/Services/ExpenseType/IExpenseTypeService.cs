using PayrollManagementAPI.DTO.ExpenseType;

namespace PayrollManagementAPI.Services.ExpenseType
{
    public interface IExpenseTypeService
    {
        Task<IEnumerable<ExpenseTypeDto>> GetAllAsync();
        Task<ExpenseTypeDto?> GetByIdAsync(int id);
        Task<ExpenseTypeDto> CreateAsync(ExpenseTypeDto dto);
        Task<ExpenseTypeDto?> UpdateAsync(int id, ExpenseTypeDto dto);
        Task<bool> DeleteAsync(int id);
    }
}
