import { reddit } from '@devvit/web/server';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: 'EJECT // Daily Calibration — Settings Are the Dungeon',
  });
};
