import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import {
  MeasurementInput,
  TrainingRange,
  WorkoutDate,
  WorkoutGoalInput,
  WriteWorkout,
} from './fitness.dto.js'
import { FitnessService } from './fitness.service.js'
import type { TrainingPeriod, WorkoutLog, WorkoutPlan } from './fitness.types.js'

@Controller('fitness')
@UseGuards(SessionGuard)
export class FitnessController {
  constructor(private readonly fitness: FitnessService) {}

  @Get() period(
    @CurrentUser() user: Identity,
    @Query() range: TrainingRange,
  ): Promise<TrainingPeriod> {
    return this.fitness.period(user.id, range.from, range.to)
  }
  @Get('plans/:id') plan(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<WorkoutPlan> {
    return this.fitness.plan(user.id, id)
  }
  @Post('plans') create(
    @CurrentUser() user: Identity,
    @Body() input: WriteWorkout,
  ): Promise<WorkoutPlan> {
    return this.fitness.create(user.id, input)
  }
  @Put('plans/:id') @HttpCode(204) update(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: WriteWorkout,
  ): Promise<void> {
    return this.fitness.replace(user.id, id, input)
  }
  @Delete('plans/:id') @HttpCode(204) delete(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.fitness.remove(user.id, id)
  }
  @Post('plans/:id/complete') @HttpCode(200) complete(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: WorkoutDate,
  ): Promise<WorkoutLog> {
    return this.fitness.complete(user.id, id, input.date)
  }
  @Post('logs') log(
    @CurrentUser() user: Identity,
    @Body() input: WriteWorkout,
  ): Promise<WorkoutLog> {
    return this.fitness.log(user.id, input)
  }
  @Delete('logs/:id') @HttpCode(204) deleteLog(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.fitness.removeLog(user.id, id)
  }
  @Post('measurements') @HttpCode(204) measurement(
    @CurrentUser() user: Identity,
    @Body() input: MeasurementInput,
  ): Promise<void> {
    return this.fitness.measurement(user.id, input)
  }
  @Put('measurements/:id') @HttpCode(204) editMeasurement(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: MeasurementInput,
  ): Promise<void> {
    return this.fitness.measurement(user.id, input, id)
  }
  @Delete('measurements/:id') @HttpCode(204) deleteMeasurement(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.fitness.removeMeasurement(user.id, id)
  }
  @Put('goal/:date') @HttpCode(204) goal(
    @CurrentUser() user: Identity,
    @Param('date') date: string,
    @Body() input: WorkoutGoalInput,
  ): Promise<void> {
    return this.fitness.goal(user.id, date, input.count)
  }
}
