import { Response } from 'express';
import { prisma } from '../services/db.js';
import { AuthenticatedRequest } from '../middleware/authMiddleware.js';
import { calculateGroupBalances } from '../services/balanceService.js';

export const createGroup = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, description, baseCurrency } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!name) {
      return res.status(400).json({ error: 'Group name is required' });
    }

    // Create group and add creator as OWNER
    const group = await prisma.group.create({
      data: {
        name,
        description,
        baseCurrency: baseCurrency || 'INR',
        members: {
          create: {
            userId,
            role: 'OWNER',
            joinedAt: new Date(),
          },
        },
      },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
        },
      },
    });

    res.status(201).json(group);
  } catch (error: any) {
    console.error('Create group error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getGroups = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Fetch all groups where the user is currently a member or has been a member historically
    const memberships = await prisma.groupMember.findMany({
      where: { userId },
      include: {
        group: {
          include: {
            members: {
              include: {
                user: {
                  select: { id: true, name: true, email: true },
                },
              },
            },
          },
        },
      },
    });

    const groups = memberships.map((m) => m.group);
    res.json(groups);
  } catch (error: any) {
    console.error('Get groups error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getGroupById = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
        },
      },
    });

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Verify requesting user is a member of the group
    const isMember = group.members.some((m) => m.userId === userId);
    if (!isMember) {
      return res.status(403).json({ error: 'Access denied' });
    }

    res.json(group);
  } catch (error: any) {
    console.error('Get group by ID error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const updateGroup = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { name, description, baseCurrency } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const group = await prisma.group.findUnique({
      where: { id },
      include: { members: true },
    });

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Check if user is OWNER or MEMBER
    const userMember = group.members.find((m) => m.userId === userId);
    if (!userMember || userMember.role !== 'OWNER') {
      return res.status(403).json({ error: 'Only the group OWNER can edit settings' });
    }

    const updatedGroup = await prisma.group.update({
      where: { id },
      data: {
        name: name || group.name,
        description: description !== undefined ? description : group.description,
        baseCurrency: baseCurrency || group.baseCurrency,
      },
    });

    res.json(updatedGroup);
  } catch (error: any) {
    console.error('Update group error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const deleteGroup = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const group = await prisma.group.findUnique({
      where: { id },
      include: { members: true },
    });

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    const userMember = group.members.find((m) => m.userId === userId);
    if (!userMember || userMember.role !== 'OWNER') {
      return res.status(403).json({ error: 'Only the group OWNER can delete the group' });
    }

    await prisma.group.delete({
      where: { id },
    });

    res.json({ message: 'Group deleted successfully' });
  } catch (error: any) {
    console.error('Delete group error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const addMember = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id: groupId } = req.params;
    const { email, role, joinedAt } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    // Verify requesting user is part of the group
    const requester = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });

    if (!requester) {
      return res.status(403).json({ error: 'Only group members can add others' });
    }

    // Find user by email
    let user = await prisma.user.findUnique({
      where: { email },
    });

    // If user doesn't exist, create a dummy/temporary user
    if (!user) {
      // Generate a temporary name from email
      const name = email.split('@')[0];
      const dummyPassword = Math.random().toString(36).slice(-8);
      const passwordHash = await import('bcryptjs').then(b => b.default.hash(dummyPassword, 10));
      user = await prisma.user.create({
        data: {
          email,
          name,
          passwordHash,
        },
      });
    }

    // Check if membership already exists
    const existingMembership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: user.id } },
    });

    if (existingMembership) {
      if (!existingMembership.leftAt) {
        return res.status(400).json({ error: 'User is already an active member of this group' });
      }

      // Rejoin: clear leftAt and reset joinedAt
      const updated = await prisma.groupMember.update({
        where: { id: existingMembership.id },
        data: {
          leftAt: null,
          joinedAt: joinedAt ? new Date(joinedAt) : new Date(),
          role: role || 'MEMBER',
        },
      });
      return res.json(updated);
    }

    // Create new membership
    const newMember = await prisma.groupMember.create({
      data: {
        groupId,
        userId: user.id,
        role: role || 'MEMBER',
        joinedAt: joinedAt ? new Date(joinedAt) : new Date(),
        leftAt: null,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    res.status(201).json(newMember);
  } catch (error: any) {
    console.error('Add member error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const removeMember = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id: groupId, memberId } = req.params; // memberId is the userId to remove
    const { leftAt } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Verify group exists
    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: { members: true },
    });

    if (!group) {
      return res.status(404).json({ error: 'Group not found' });
    }

    // Check permissions: requesting user must be group OWNER or the member themselves
    const requester = group.members.find((m) => m.userId === userId);
    if (!requester || (requester.role !== 'OWNER' && requester.userId !== memberId)) {
      return res.status(403).json({ error: 'Only owners or the member themselves can leave/remove members' });
    }

    const memberToUpdate = group.members.find((m) => m.userId === memberId);
    if (!memberToUpdate) {
      return res.status(404).json({ error: 'Member not found in this group' });
    }

    if (memberToUpdate.leftAt) {
      return res.status(400).json({ error: 'Member is already inactive' });
    }

    // Soft-delete by setting leftAt date
    const updated = await prisma.groupMember.update({
      where: { id: memberToUpdate.id },
      data: {
        leftAt: leftAt ? new Date(leftAt) : new Date(),
      },
    });

    res.json(updated);
  } catch (error: any) {
    console.error('Remove member error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getMembershipHistory = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id: groupId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Verify requesting user belongs to the group
    const requester = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });

    if (!requester) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const members = await prisma.groupMember.findMany({
      where: { groupId },
      include: {
        user: {
          select: { id: true, name: true, email: true },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });

    res.json(members);
  } catch (error: any) {
    console.error('Get membership history error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
};

export const getGroupBalancesController = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id: groupId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Verify membership
    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId } },
    });

    if (!membership) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const summary = await calculateGroupBalances(groupId);
    res.json(summary);
  } catch (error: any) {
    console.error('Get group balances controller error:', error);
    res.status(500).json({ error: error.message || 'Internal server error' });
  }
};

