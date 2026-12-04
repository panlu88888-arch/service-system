"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface ErpCode {
  id: string;
  erp_code: string;
  name: string;
  short_name: string;
  product_type?: string;
}

interface ErpCodeContextType {
  erpCodes: ErpCode[];
  loading: boolean;
  refresh: () => Promise<void>;
  // 根据简称或名称获取ERP编码
  getErpCode: (name: string) => string | null;
}

const ErpCodeContext = createContext<ErpCodeContextType>({
  erpCodes: [],
  loading: true,
  refresh: async () => {},
  getErpCode: () => null,
});

export function ErpCodeProvider({ children }: { children: ReactNode }) {
  const [erpCodes, setErpCodes] = useState<ErpCode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchErpCodes();
  }, []);

  const fetchErpCodes = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/erp-codes");
      const data = await res.json();
      if (data.data) {
        setErpCodes(data.data);
      }
    } catch (error) {
      console.error("获取ERP编码失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const getErpCode = (name: string): string | null => {
    const code = erpCodes.find(
      (c) => c.short_name === name || c.name === name
    );
    return code?.erp_code || null;
  };

  return (
    <ErpCodeContext.Provider value={{ erpCodes, loading, getErpCode, refresh: fetchErpCodes }}>
      {children}
    </ErpCodeContext.Provider>
  );
}

export function useErpCodes() {
  return useContext(ErpCodeContext);
}
