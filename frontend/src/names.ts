// Who sits where, seen from your seat. Solo play has the three from the Stube.
import { createContext, useContext } from 'react';
import { NAMES } from './api';

export const Names = createContext<string[]>(NAMES);
export const useNames = () => useContext(Names);
