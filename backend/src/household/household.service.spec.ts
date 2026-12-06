import { ConflictException, ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { HouseholdService } from './household.service';

const OWNER = 'owner-1';
const owner = { id: OWNER, email: 'tomi@x.fi' };
const member = { id: 'm-1', email: 'annukka@x.fi' };

function make(users: any[] = []) {
  const admin = {
    listUsers: jest.fn().mockResolvedValue({ data: { users }, error: null }),
    createUser: jest.fn(async (args: any) => ({
      data: { user: { id: 'new', email: args.email, app_metadata: args.app_metadata, created_at: 'now' } },
      error: null,
    })),
    getUserById: jest.fn(async (id: string) => ({ data: { user: users.find((u) => u.id === id) ?? null }, error: null })),
    deleteUser: jest.fn().mockResolvedValue({ error: null }),
  };
  return { admin, service: new HouseholdService({ auth: { admin } } as any, OWNER) };
}

describe('HouseholdService', () => {
  const users = [
    { id: 'm-1', email: 'annukka@x.fi', app_metadata: { home_erp_household: OWNER } },
    { id: OWNER, email: 'tomi@x.fi', app_metadata: {} },
    { id: 'stranger', email: 's@x.fi', app_metadata: {} },
  ];

  it('listaa omistajan ja jäsenet, omistaja ensin, ei muita tunnuksia', async () => {
    const { service } = make(users);
    const s = await service.summary(member);
    expect(s.me).toEqual({ id: 'm-1', email: 'annukka@x.fi', isOwner: false });
    expect(s.members.map((m) => [m.email, m.role])).toEqual([
      ['tomi@x.fi', 'omistaja'],
      ['annukka@x.fi', 'jasen'],
    ]);
  });

  it('omistaja lisää jäsenen, jonka app_metadata osoittaa omistajaan', async () => {
    const { service, admin } = make();
    const m = await service.addMember(owner, ' Annukka@X.fi ', 'salasana123');
    expect(admin.createUser).toHaveBeenCalledWith({
      email: 'annukka@x.fi',
      password: 'salasana123',
      email_confirm: true,
      app_metadata: { home_erp_household: OWNER },
    });
    expect(m.role).toBe('jasen');
  });

  it('jäsen ei voi lisätä eikä poistaa jäseniä', async () => {
    const { service } = make(users);
    await expect(service.addMember(member, 'a@b.fi', 'salasana123')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.removeMember(member, 'm-1')).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('olemassa oleva sähköposti antaa selkeän virheen', async () => {
    const { service, admin } = make();
    admin.createUser.mockResolvedValueOnce({ data: { user: null }, error: { message: 'A user with this email address has already been registered' } } as any);
    await expect(service.addMember(owner, 'a@b.fi', 'salasana123')).rejects.toBeInstanceOf(ConflictException);
  });

  it('poistaa vain oman kotitalouden jäsenen, ei omistajaa eikä vierasta', async () => {
    const { service, admin } = make(users);
    await expect(service.removeMember(owner, OWNER)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.removeMember(owner, 'stranger')).rejects.toBeInstanceOf(NotFoundException);
    await service.removeMember(owner, 'm-1');
    expect(admin.deleteUser).toHaveBeenCalledTimes(1);
    expect(admin.deleteUser).toHaveBeenCalledWith('m-1');
  });
});
