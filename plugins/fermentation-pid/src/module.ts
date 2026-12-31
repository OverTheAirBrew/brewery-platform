import { Module } from '@nestjs/common';
import { FermentationPid } from './logic.js';

@Module({
  providers: [FermentationPid],
  exports: [FermentationPid],
})
export class FermentationPidModule {}
