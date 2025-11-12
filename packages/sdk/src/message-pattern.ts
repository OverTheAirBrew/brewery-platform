import { applyDecorators } from '@nestjs/common';
import { MessagePattern as NestMessagePattern } from '@nestjs/microservices';

export const MessagePattern = (pattern: string) => {
  const postfix = process.env.MQTT_POSTFIX;
  const resolvedPattern = postfix ? `${pattern}/${postfix}` : pattern;
  return applyDecorators(NestMessagePattern(resolvedPattern));
};
