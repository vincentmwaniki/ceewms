// Every menu item = one backend endpoint + the columns to show. Add a line to add a page.
export type Item = { label: string; path: string; endpoint: string; cols: string[] };
export type Portal = { key: string; title: string; base: string; roles: string[]; items: Item[] };
export const homeFor = (role: string) =>
  role === "national_admin" ? "/national" : ["county_admin","legal_officer","finance","waste_officer","cwo_supervisor"].includes(role) ? "/county" : role === "officer" ? "/officer" : "/citizen";
export const portals: Portal[] = [
 { key:"national", title:"National Administration", base:"/national", roles:["national_admin"], items:[
  {label:"Counties",path:"counties",endpoint:"/counties",cols:["name","code","status"]},
  {label:"National analytics",path:"analytics",endpoint:"/analytics/national",cols:["county","tickets","paid","outstanding"]},
  {label:"Audit logs",path:"audit",endpoint:"/audit-logs",cols:["created_at","user","action","record"]},
  {label:"Platform users",path:"users",endpoint:"/users",cols:["name","role","county"]}]},
 { key:"county", title:"County Administration", base:"/county", roles:["county_admin","legal_officer","finance","waste_officer","cwo_supervisor"], items:[
  {label:"Tickets",path:"tickets",endpoint:"/tickets",cols:["ticket_no","offence","status","penalty","issued_at"]},
  {label:"Offences & penalties",path:"rules",endpoint:"/rules",cols:["offence","penalty","cwo_hours","version","status","effective_date"]},
  {label:"Rule approvals",path:"approvals",endpoint:"/rules/approvals",cols:["offence","version","stage","legal_reference"]},
  {label:"Staff & invitations",path:"officers",endpoint:"/users?role=officer",cols:["name","badge","ward","status"]},
  {label:"Corrective work",path:"cwo",endpoint:"/cwo",cols:["ticket_no","required_hours","completed_hours","status"]},
  {label:"Payments",path:"payments",endpoint:"/payments",cols:["reference","amount","status","reconciled"]},
  {label:"Disputes",path:"disputes",endpoint:"/disputes",cols:["ticket_no","status","submitted_at"]},
  {label:"Community reports",path:"reports",endpoint:"/reports",cols:["category","ward","status","created_at"]},
  {label:"Waste categories",path:"waste",endpoint:"/waste/categories",cols:["name","bin_colour","schedule"]},
  {label:"Inspections",path:"inspections",endpoint:"/inspections",cols:["site_type","ward","result","date"]},
  {label:"Wards & sub-counties",path:"wards",endpoint:"/wards",cols:["name","sub_county"]},
  {label:"Audit logs",path:"audit",endpoint:"/audit-logs",cols:["created_at","user","action","record"]}]},
 { key:"officer", title:"Enforcement Officer", base:"/officer", roles:["officer"], items:[
  {label:"My tickets",path:"tickets",endpoint:"/tickets?mine=1",cols:["ticket_no","offence","status","issued_at"]},
  {label:"Corrective work",path:"cwo",endpoint:"/cwo?mine=1",cols:["ticket_no","required_hours","status"]},
  {label:"Inspections",path:"inspections",endpoint:"/inspections?mine=1",cols:["site_type","result","date"]},
  {label:"Notifications",path:"notifications",endpoint:"/notifications",cols:["created_at","message"]}]},
 { key:"citizen", title:"Citizen Portal", base:"/citizen", roles:["citizen"], items:[
  {label:"My tickets",path:"tickets",endpoint:"/citizen/tickets",cols:["ticket_no","offence","penalty","status"]},
  {label:"Payments",path:"payments",endpoint:"/citizen/payments",cols:["reference","amount","status"]},
  {label:"My disputes",path:"disputes",endpoint:"/citizen/disputes",cols:["ticket_no","status"]},
  {label:"My reports",path:"reports",endpoint:"/citizen/reports",cols:["category","status","created_at"]}]},
];
