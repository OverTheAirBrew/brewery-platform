import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { TokenResponse, UserDto } from '@overtheairbrew/models';
import { createHash } from 'crypto';

/* istanbul ignore start */
@Injectable()
export class UsersService {
  /* istanbul ignore stop */
  constructor(@Inject(JwtService) private readonly jwtService: JwtService) {}

  private readonly users = [
    {
      userId: 1,
      userName: 'nick@overtheairbrew.com',
      password: 'password',
    },
  ];

  async login(user: UserDto) {
    const fetchedUser = this.users.find(
      (u) => u.userName === user.email && u.password === user.password,
    );

    if (!fetchedUser) {
      throw new UnauthorizedException('Username or password was incorrect.');
    }

    const userInformation = {
      sub: fetchedUser.userId,
      username: fetchedUser.userName,
      emailHash: createHash('md5').update(fetchedUser.userName).digest('hex'),
      role: 'admin',
    };

    return TokenResponse.parse({
      ...userInformation,
      token: await this.jwtService.signAsync(userInformation),
    });
  }
}
