'use client';

import React, { createContext, useContext, useState, ReactNode } from 'react';

interface Business {
  id: number;
  slug: string;
  name: string;
  phone: string | null;
  website: string | null;
  address: string | null;
  rating: number | null;
  city: string | null;
  state: string | null;
  category: string | null;
  source: string | null;
  status: string;
  leadStatus: string | null;
  leadValue: number | null;
  priority: string | null;
  location: string | null;
  whatsappStatus?: string | null;
  whatsappCheckedAt?: string | null;
  whatsappCheckError?: string | null;
  images?: string[];
  createdAt: string;
}

interface Meta {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  filters: {
    categories: string[];
    locations: string[];
    sources: string[];
    jobIds: string[];
  };
  jobStats: {
    jobId: string;
    count: number;
    createdAt: string;
  }[];
}

interface BusinessTableContextType {
  businesses: Business[];
  setBusinesses: React.Dispatch<React.SetStateAction<Business[]>>;
  meta: Meta | null;
  setMeta: (m: Meta | null) => void;
  page: number;
  setPage: (p: number) => void;
  scrollPosition: number;
  setScrollPosition: (p: number) => void;
  search: string;
  setSearch: (s: string) => void;
  locationFilter: string;
  setLocationFilter: (l: string) => void;
  categoryFilter: string;
  setCategoryFilter: (c: string) => void;
  jobIdFilter: string;
  setJobIdFilter: (j: string) => void;
  hasMore: boolean;
  setHasMore: (h: boolean) => void;
  statusFilter: string;
  setStatusFilter: (s: string) => void;
  whatsappStatusFilter: string;
  setWhatsappStatusFilter: (w: string) => void;
  userFilter: string;
  setUserFilter: (u: string) => void;
}

const BusinessTableContext = createContext<BusinessTableContextType | undefined>(undefined);

export function BusinessTableProvider({ children }: { children: ReactNode }) {
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [page, setPage] = useState(1);
  const [scrollPosition, setScrollPosition] = useState(0);
  const [search, setSearch] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [jobIdFilter, setJobIdFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [whatsappStatusFilter, setWhatsappStatusFilter] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [hasMore, setHasMore] = useState(true);

  return (
    <BusinessTableContext.Provider value={{
      businesses, setBusinesses,
      meta, setMeta,
      page, setPage,
      scrollPosition, setScrollPosition,
      search, setSearch,
      locationFilter, setLocationFilter,
      categoryFilter, setCategoryFilter,
      jobIdFilter, setJobIdFilter,
      hasMore, setHasMore,
      statusFilter, setStatusFilter,
      whatsappStatusFilter, setWhatsappStatusFilter,
      userFilter, setUserFilter
    }}>
      {children}
    </BusinessTableContext.Provider>
  );
}

export function useBusinessTable() {
  const context = useContext(BusinessTableContext);
  if (context === undefined) {
    throw new Error('useBusinessTable must be used within a BusinessTableProvider');
  }
  return context;
}
