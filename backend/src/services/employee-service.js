import { employeeModel } from '../models/employee-model.js';

export const employeeService = {
  list: () => employeeModel.list(),
  async get(id) {
    const employee = await employeeModel.findById(id);
    if (!employee) {
      const error = new Error('Employee not found');
      error.status = 404;
      throw error;
    }
    return employee;
  },
  async create(employee) {
    try {
      return await employeeModel.create(employee);
    } catch (error) {
      if (error.code === '23505') {
        const conflict = new Error('An employee with this email already exists');
        conflict.status = 409;
        throw conflict;
      }
      throw error;
    }
  },
  async update(id, employee) {
    try {
      const updated = await employeeModel.update(id, employee);
      if (!updated) {
        const error = new Error('Employee not found');
        error.status = 404;
        throw error;
      }
      return updated;
    } catch (error) {
      if (error.code === '23505') {
        const conflict = new Error('An employee with this email already exists');
        conflict.status = 409;
        throw conflict;
      }
      throw error;
    }
  },
  async remove(id) {
    if (!await employeeModel.remove(id)) {
      const error = new Error('Employee not found');
      error.status = 404;
      throw error;
    }
  },
};
