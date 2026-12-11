import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiCookieAuth, ApiTags } from '@nestjs/swagger'
import { SetOccurrence } from '../recurrence/recurrence.dto.js'
import type { Identity } from '../auth/auth.types.js'
import { CurrentUser } from '../auth/current-user.decorator.js'
import { SessionGuard } from '../auth/session.guard.js'
import {
  SubtaskInput,
  TaskCategoryInput,
  TaskCompletion,
  TaskMove,
  TasksQuery,
  WriteTask,
} from './task.dto.js'
import type { Subtask, Task, TaskCategory, TaskView } from './task.types.js'
import { TasksService } from './tasks.service.js'

@ApiTags('Tasks')
@ApiBearerAuth()
@ApiCookieAuth()
@UseGuards(SessionGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  list(
    @CurrentUser() user: Identity,
    @Query() filters: TasksQuery,
  ): Promise<{ items: TaskView[]; nextOffset: number | null }> {
    return this.tasks.list(user.id, filters)
  }

  @Get('categories')
  categories(@CurrentUser() user: Identity): Promise<TaskCategory[]> {
    return this.tasks.categories(user.id)
  }

  @Post('categories')
  addCategory(
    @CurrentUser() user: Identity,
    @Body() input: TaskCategoryInput,
  ): Promise<TaskCategory> {
    return this.tasks.addCategory(user.id, input.name)
  }

  @Delete('categories/:id')
  @HttpCode(204)
  removeCategory(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.tasks.removeCategory(user.id, id)
  }

  @Get('carry-over')
  carriedOver(@CurrentUser() user: Identity): Promise<Task[]> {
    return this.tasks.carriedOver(user.id)
  }

  @Get(':id')
  get(@CurrentUser() user: Identity, @Param('id', ParseUUIDPipe) id: string): Promise<Task> {
    return this.tasks.get(user.id, id)
  }

  @Post()
  create(@CurrentUser() user: Identity, @Body() input: WriteTask): Promise<Task> {
    return this.tasks.create(user.id, input)
  }

  @Put(':id')
  replace(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: WriteTask,
  ): Promise<Task> {
    return this.tasks.replace(user.id, id, input)
  }

  @Put(':id/completion')
  complete(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: TaskCompletion,
  ): Promise<Task> {
    return this.tasks.complete(user.id, id, input.completed)
  }

  @Patch('carry-over/today')
  @HttpCode(204)
  moveCarriedOver(@CurrentUser() user: Identity): Promise<void> {
    return this.tasks.moveCarriedOver(user.id)
  }

  @Patch(':id/schedule')
  move(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: TaskMove,
  ): Promise<Task> {
    return this.tasks.carryForward(user.id, id, input.date)
  }

  @Put(':id/occurrences/:date')
  @HttpCode(204)
  occurrence(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
    @Body() input: SetOccurrence,
  ): Promise<void> {
    return this.tasks.setOccurrence(user.id, id, date, input.state)
  }

  @Get(':id/occurrences/:date/subtasks')
  occurrenceChecklist(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
  ): Promise<Subtask[]> {
    return this.tasks.occurrenceChecklist(user.id, id, date)
  }

  @Put(':id/occurrences/:date/subtasks/:subtaskId/completion')
  @HttpCode(204)
  completeOccurrenceSubtask(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date') date: string,
    @Param('subtaskId', ParseUUIDPipe) subtaskId: string,
    @Body() input: TaskCompletion,
  ): Promise<void> {
    return this.tasks.completeOccurrenceSubtask(user.id, id, date, subtaskId, input.completed)
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: Identity, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.tasks.remove(user.id, id)
  }

  @Post(':id/subtasks')
  addSubtask(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() input: SubtaskInput,
  ): Promise<Subtask> {
    return this.tasks.addSubtask(user.id, id, input.title)
  }

  @Put(':id/subtasks/:subtaskId')
  renameSubtask(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('subtaskId', ParseUUIDPipe) subtaskId: string,
    @Body() input: SubtaskInput,
  ): Promise<Subtask> {
    return this.tasks.changeSubtask(user.id, id, subtaskId, input)
  }

  @Put(':id/subtasks/:subtaskId/completion')
  completeSubtask(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('subtaskId', ParseUUIDPipe) subtaskId: string,
    @Body() input: TaskCompletion,
  ): Promise<Subtask> {
    return this.tasks.changeSubtask(user.id, id, subtaskId, input)
  }

  @Delete(':id/subtasks/:subtaskId')
  @HttpCode(204)
  removeSubtask(
    @CurrentUser() user: Identity,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('subtaskId', ParseUUIDPipe) subtaskId: string,
  ): Promise<void> {
    return this.tasks.removeSubtask(user.id, id, subtaskId)
  }
}
