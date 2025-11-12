import {
  Body,
  Controller,
  Inject,
  Param,
  Patch,
  Post,
  UsePipes,
} from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiTags } from '@nestjs/swagger';
import { ApiKeyDto } from '@overtheairbrew/models';
import { ApiKeysService } from './api-keys.service';
import { ZodBodyValidationPipe } from '../../validation/validation.pipe';
import { z } from 'zod';

const CreateApiKeySchema = z.object({
  name: z.string().min(1),
});

type CreateApiKeyRequest = z.infer<typeof CreateApiKeySchema>;

/* istanbul ignore start */
@Controller('api-keys')
@ApiTags('api-key')
@ApiBearerAuth()
export class ApiKeysController {
  /* istanbul ignore stop */
  constructor(
    @Inject(ApiKeysService) private readonly keysService: ApiKeysService,
  ) {}

  @Post('/')
  @ApiCreatedResponse({
    type: ApiKeyDto,
  })
  @UsePipes(new ZodBodyValidationPipe(CreateApiKeySchema))
  async createApiKey(@Body() body: CreateApiKeyRequest) {
    return this.keysService.createApiKey(body.name);
  }

  @Patch('/:apiKeyId')
  @ApiCreatedResponse({
    type: ApiKeyDto,
  })
  async regenerateApiKey(@Param('apiKeyId') apiKeyId: string) {
    return await this.keysService.regenerateApiKey(apiKeyId);
  }
}
