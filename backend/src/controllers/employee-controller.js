import { employeeService } from '../services/employee-service.js';

export const employeeController = {
  async list(_req, res, next) {
    try {
      res.json(await employeeService.list());
    } catch (error) {
      next(error);
    }
  },
  async get(req, res, next) {
    try {
      res.json(await employeeService.get(Number(req.params.id)));
    } catch (error) {
      next(error);
    }
  },
  async create(req, res, next) {
    try {
      res.status(201).json(await employeeService.create(req.body));
    } catch (error) {
      next(error);
    }
  },
  async update(req, res, next) {
    try {
      res.json(await employeeService.update(Number(req.params.id), req.body));
    } catch (error) {
      next(error);
    }
  },
  async remove(req, res, next) {
    try {
      await employeeService.remove(Number(req.params.id));
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  },
};
