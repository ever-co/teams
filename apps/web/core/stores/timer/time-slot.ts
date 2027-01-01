import { atom } from 'jotai';
import { IDetailTimerSite } from '@/core/types/interfaces/timer/detail-timer-site';
import { TTimeSlot } from '@/core/types/schemas';

export const timeSlotsState = atom<TTimeSlot[]>([]);

export const timeAppVisitedDetail = atom<IDetailTimerSite>();
