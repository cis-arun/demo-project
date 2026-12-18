import { Router } from 'express';
import { z } from 'zod';
import { employeeController } from '../controllers/employee-controller.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const idSchema = z.object({ id: z.coerce.number().int().positive() });
const employeeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  department: z.string().trim().min(1).max(100),
  designation: z.string().trim().min(1).max(100),
  salary: z.coerce.number().finite().min(0).max(999999999.99),
}).strict();

router.get('/', employeeController.list);
router.get('/:id', validate({ params: idSchema }), employeeController.get);
router.post('/', validate({ body: employeeSchema }), employeeController.create);
router.put('/:id', validate({ params: idSchema, body: employeeSchema }), employeeController.update);
router.delete('/:id', validate({ params: idSchema }), employeeController.remove);

export default router;
