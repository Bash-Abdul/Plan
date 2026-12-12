import { BadRequestException, Injectable } from '@nestjs/common'
import { AssistancePreferencesRepository } from './assistance-preferences.repository.js'
import { defaultAssistance } from './assistance.types.js'
import type { AssistancePreferences } from './assistance.types.js'

@Injectable()
export class AssistancePreferencesService {
  constructor(private readonly repository: AssistancePreferencesRepository) {}

  async get(userId: string): Promise<AssistancePreferences> {
    return (await this.repository.find(userId)) ?? defaultAssistance()
  }

  async introduction(userId: string): Promise<{ show: boolean }> {
    return { show: !(await this.repository.find(userId)) }
  }

  dismissIntroduction(userId: string): Promise<void> {
    return this.repository.dismissIntroduction(userId, defaultAssistance())
  }

  save(userId: string, input: AssistancePreferences): Promise<AssistancePreferences> {
    const { quietStart, quietEnd } = input
    if (!quietStart !== !quietEnd || (quietStart && quietStart === quietEnd))
      throw new BadRequestException('Choose different start and end times for quiet hours')
    return this.repository.save(userId, input)
  }
}
