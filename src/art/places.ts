/** What the place of each world looks like. */
import type { WorldName } from '../sim/level.ts';
import { backyard } from './backyard.ts';
import { nightclub } from './club.ts';
import { gala } from './mansion.ts';
import { moonbase } from './moon.ts';
import type { Place } from './scenery.ts';
import { marina } from './yacht.ts';

export const PLACES: Record<WorldName, Place> = { backyard, club: nightclub, yacht: marina, mansion: gala, moon: moonbase };
