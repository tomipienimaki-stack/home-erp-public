import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseClient, User } from '@supabase/supabase-js';
import { HOUSEHOLD_META_KEY, isHouseholdMember, RequestUser } from '../auth/household-member';
import { SINGLE_USER_ID, SUPABASE_CLIENT } from '../supabase/supabase.module';

export interface HouseholdMember {
  id: string;
  email: string | null;
  role: 'omistaja' | 'jasen';
  created_at: string | null;
  last_sign_in_at: string | null;
}

export interface HouseholdSummary {
  me: { id: string; email: string | null; isOwner: boolean };
  members: HouseholdMember[];
}

@Injectable()
export class HouseholdService {
  private readonly logger = new Logger(HouseholdService.name);

  constructor(
    @Inject(SUPABASE_CLIENT) private readonly sb: SupabaseClient,
    @Inject(SINGLE_USER_ID) private readonly ownerId: string,
  ) {}

  isOwner(user: RequestUser | undefined): boolean {
    return !!user && user.id === this.ownerId;
  }

  private toMember(u: User): HouseholdMember {
    return {
      id: u.id,
      email: u.email ?? null,
      role: u.id === this.ownerId ? 'omistaja' : 'jasen',
      created_at: u.created_at ?? null,
      last_sign_in_at: u.last_sign_in_at ?? null,
    };
  }

  private async allUsers(): Promise<User[]> {
    const users: User[] = [];
    for (let page = 1; page <= 20; page++) {
      const { data, error } = await this.sb.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) {
        this.logger.error(`listUsers epäonnistui: ${error.message}`);
        throw new InternalServerErrorException('Käyttäjiä ei saatu haettua.');
      }
      users.push(...data.users);
      if (data.users.length < 1000) break;
    }
    return users;
  }

  async summary(me: RequestUser | undefined): Promise<HouseholdSummary> {
    const members = (await this.allUsers())
      .filter((u) => isHouseholdMember(u, this.ownerId))
      .map((u) => this.toMember(u))
      .sort((a, b) => (a.role === b.role ? (a.email ?? '').localeCompare(b.email ?? '') : a.role === 'omistaja' ? -1 : 1));
    return {
      me: { id: me?.id ?? this.ownerId, email: me?.email ?? null, isOwner: this.isOwner(me) },
      members,
    };
  }

  async addMember(me: RequestUser | undefined, email: string, password: string): Promise<HouseholdMember> {
    if (!this.isOwner(me)) throw new ForbiddenException('Vain omistaja voi lisätä jäseniä.');
    const { data, error } = await this.sb.auth.admin.createUser({
      email: email.trim().toLowerCase(),
      password,
      email_confirm: true,
      app_metadata: { [HOUSEHOLD_META_KEY]: this.ownerId },
    });
    if (error || !data?.user) {
      const msg = error?.message ?? '';
      if (/already|exists|registered/i.test(msg)) {
        throw new ConflictException('Tällä sähköpostilla on jo tunnus.');
      }
      if (/password/i.test(msg)) throw new BadRequestException('Salasana ei kelpaa: ' + msg);
      this.logger.error(`createUser epäonnistui: ${msg}`);
      throw new InternalServerErrorException('Jäsenen lisääminen epäonnistui.');
    }
    return this.toMember(data.user);
  }

  async removeMember(me: RequestUser | undefined, id: string): Promise<void> {
    if (!this.isOwner(me)) throw new ForbiddenException('Vain omistaja voi poistaa jäseniä.');
    if (id === this.ownerId) throw new BadRequestException('Omistajaa ei voi poistaa.');
    const { data, error } = await this.sb.auth.admin.getUserById(id);
    if (error || !data?.user || !isHouseholdMember(data.user, this.ownerId)) {
      throw new NotFoundException('Jäsentä ei löytynyt.');
    }
    const del = await this.sb.auth.admin.deleteUser(id);
    if (del.error) {
      this.logger.error(`deleteUser epäonnistui: ${del.error.message}`);
      throw new InternalServerErrorException('Jäsenen poistaminen epäonnistui.');
    }
  }
}
