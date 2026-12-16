import { describe, expect, it } from "vitest";
import { makePublicSnapshot } from "@/lib/bunny-public-snapshot";
import { decodeProposal, encodeProposal, makeTransport } from "@/lib/hotels";

const commissions = {hotel:{kind:"percent" as const,value:5},air:{kind:"fixed" as const,value:0},bus:{kind:"fixed" as const,value:0}};
const transport = makeTransport("none","Pirenópolis");
transport.outbound.ticket={path:"uploads/interno.pdf",name:"Interno",type:"application/pdf"};
const p={s:{destino:"Pirenópolis",checkin:"2027-01-03",checkout:"2027-01-05",hospedes:"2",rav:0,
  cliente:"Demonstração",email:"interno@example.invalid",transport,interestFreeInstallments:0},
  hotels:[{name:"Hotel",address:"Centro",stars:3,nightly:100,total:200,image:"https://example.invalid/hotel.jpg",
  sourceUrl:"https://example.invalid/private",providerListingId:"secret"}]};
describe("projeção de proposta para cliente",()=>{
  it("usa a comissão do servidor e não entrega contatos, bilhetes ou origem de fornecedor",()=>{
    const view=makePublicSnapshot(encodeProposal(p),commissions,undefined);
    const visible=decodeProposal(view.payload)!;
    expect(view.cents).toEqual([21000]);
    expect(visible.s.email).toBeUndefined();
    expect(visible.s.transport?.outbound.ticket).toBeUndefined();
    expect(visible.hotels[0].sourceUrl).toBeUndefined();
    expect(visible.hotels[0].providerListingId).toBeUndefined();
  });
  it("não permite data impossível nem custo negativo",()=>{
    expect(()=>makePublicSnapshot(encodeProposal({...p,s:{...p.s,checkin:"2027-01-32"}}),commissions,undefined)).toThrow();
    expect(()=>makePublicSnapshot(encodeProposal({...p,hotels:[{...p.hotels[0],total:-1}]}),commissions,undefined)).toThrow();
  });
});
