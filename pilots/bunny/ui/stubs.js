export const useServerFn = (fn) => fn;
export async function getAgencyContact() { return null; }
export async function acceptProposalPackage() { throw new Error('Confirmações desativadas no piloto.'); }
const disabled = async () => { throw new Error('Integração externa desativada no piloto.'); };
export const viewTicket = disabled;
export const getHotelDetails = disabled;
export const getBookingDetails = disabled;
export const getAirbnbDetails = disabled;
export const getValidAccessToken = async () => null;
export const supabase = { auth: { getSession: async () => ({ data: { session: null } }) } };
