import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { ALLOW_API_KEY } from './api-key.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ApiKeysService } from '../api/api-keys/api-keys.service';
import { ADMIN_ONLY_KEY } from './admin.decorator';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(JwtService) private readonly jwtService: JwtService,
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(ApiKeysService) private apiKeysService: ApiKeysService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) return true;

    const useApiKey = this.reflector.getAllAndOverride<boolean>(ALLOW_API_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest();

    if (useApiKey) {
      const apiKey = this.extractApiKeyFromHeaderOrQuery(request);
      if (apiKey) {
        const apiKeyValid = await this.apiKeysService.validateApiKey(apiKey);
        if (apiKeyValid) return true;
      }

      throw new UnauthorizedException();
    }

    const token = this.extractTokenFromHeader(request);
    if (!token) throw new UnauthorizedException();

    try {
      const payload = await this.jwtService.verifyAsync(token);
      request['user'] = payload;

      const adminOnly = this.reflector.getAllAndOverride<boolean>(
        ADMIN_ONLY_KEY,
        [context.getHandler(), context.getClass()],
      );

      if (adminOnly && payload.role !== 'admin') {
        throw new ForbiddenException('Administrator access is required');
      }
    } catch (err) {
      if (err instanceof ForbiddenException) {
        throw err;
      }
      console.log(err);
      throw new UnauthorizedException();
    }

    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];

    return type === 'Bearer' ? token : undefined;
  }

  private extractApiKeyFromHeaderOrQuery(request: Request): string | undefined {
    return (
      request.headers['x-api-key']?.toString() ||
      request.query['api-key']?.toString()
    );
  }
}
