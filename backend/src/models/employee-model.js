import { pool } from '../config/database.js';

const fields = 'id, name, email, department, designation, salary, created_at, updated_at';

export const employeeModel = {
  async list() {
    const { rows } = await pool.query(`SELECT ${fields} FROM employees ORDER BY name ASC, id ASC`);
    return rows;
  },

  async findById(id) {
    const { rows } = await pool.query(`SELECT ${fields} FROM employees WHERE id = $1`, [id]);
    return rows[0] || null;
  },

  async create(employee) {
    const { rows } = await pool.query(
      `INSERT INTO employees (name, email, department, designation, salary)
       VALUES ($1, $2, $3, $4, $5) RETURNING ${fields}`,
      [employee.name, employee.email, employee.department, employee.designation, employee.salary],
    );
    return rows[0];
  },

  async update(id, employee) {
    const { rows } = await pool.query(
      `UPDATE employees
       SET name = $1, email = $2, department = $3, designation = $4, salary = $5, updated_at = NOW()
       WHERE id = $6 RETURNING ${fields}`,
      [employee.name, employee.email, employee.department, employee.designation, employee.salary, id],
    );
    return rows[0] || null;
  },

  async remove(id) {
    const { rowCount } = await pool.query('DELETE FROM employees WHERE id = $1', [id]);
    return rowCount > 0;
  },
};
