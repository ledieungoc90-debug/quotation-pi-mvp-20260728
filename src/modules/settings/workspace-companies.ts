import { listProducts } from "@/modules/products/service";
import {
  getCompanyProfile,
  getPreferredCompany,
  listCompanyProfiles,
  renameCompanyInternalName,
  runCompanyProfileTransaction,
  saveIncompleteCompanyProfile,
  setLastUsedCompany,
  type CompanyProfileRow,
} from "./company-service";

export type ProductRow = {
  id: string;
  code: string;
  [key: string]: unknown;
};

export function isCompanyComplete(company:CompanyProfileRow){
  return Boolean(company.company.trim()&&company.address.trim()&&company.phone.trim());
}

export function ensureWorkspaceCompanies(){
  return runCompanyProfileTransaction(()=>{
    const profiles=listCompanyProfiles(true);
    let viwan=profiles.find((company)=>company.internal_name==="维万");
    if(!viwan){
      const candidates=profiles.filter((company)=>company.internal_name!=="Panvetor"&&company.active);
      const legacy=candidates.find((company)=>company.is_default)??candidates[0];
      const id=legacy
        ? renameCompanyInternalName(legacy.id,"维万")
        : saveIncompleteCompanyProfile({internalName:"维万",company:"维万"});
      viwan=getCompanyProfile(id)!;
    }
    const currentProfiles=listCompanyProfiles(true);
    let panvetor=currentProfiles.find((company)=>company.internal_name==="Panvetor");
    if(!panvetor){
      const id=saveIncompleteCompanyProfile({internalName:"Panvetor",company:"Panvetor"});
      panvetor=getCompanyProfile(id)!;
    }
    return{viwanId:viwan.id,panvetorId:panvetor.id};
  });
}

export function listWorkspaceProducts(_companyId:string){
  return listProducts() as ProductRow[];
}

export function loadWorkspaceCompanies(){
  const companies=listCompanyProfiles(false).filter((company)=>company.internal_name==="维万"||company.internal_name==="Panvetor");
  if(!companies.length)throw new Error("工作区公司尚未初始化");
  const preferred=getPreferredWorkspaceCompany(companies);
  return{companyIds:companies.map((company)=>company.id),currentCompanyId:preferred.id};
}

function getPreferredWorkspaceCompany(companies:CompanyProfileRow[]){
  const preferredId=getPreferredCompany()?.id;
  return companies.find((company)=>company.id===preferredId)??companies.find((company)=>company.internal_name==="维万")??companies[0];
}

export function selectWorkspaceCompany(companyId:string){
  const allowed=listCompanyProfiles(false).some((company)=>company.id===companyId&&(company.internal_name==="维万"||company.internal_name==="Panvetor"));
  if(!allowed)throw new Error("工作区公司不可用");
  setLastUsedCompany(companyId);
}
