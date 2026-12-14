import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Plane, Bus, Shield, Building2, Users, MapPin, Calendar, Search as SearchIcon, Filter, Star, CreditCard, Trash2, Link2, Check, ChevronDown, Loader2, Settings, UserRound } from "lucide-react";
import { brl, nightsBetween, encodeProposal, decodeProposal, makeTransport, isCaldasNovas, iataOf, cityIata, type Flight, type TransportMode, type Search, type Hotel } from "@/lib/hotels";
import { needsRoomTotalConfirmation } from "@/lib/hotel-room-total";
import { searchDestinations, searchHotels } from "@/lib/passhub.functions";
import { RoomOccupancyPicker } from "@/components/RoomOccupancyPicker";
import { allChildAges, countAdults, restoreRoomOccupancies, type RoomOccupancy } from "@/lib/room-occupancy";
import { searchAirbnb } from "@/lib/airbnb.functions";
import { searchRateHawk } from "@/lib/ratehawk-quotes.functions";
import { ProposalView } from "@/routes/proposta";
import { RateHawkResults } from "@/components/RateHawkResults";
import type { RateHawkQuote } from "@/lib/ratehawk-quotes";
import { searchBooking, refreshBookingQuote } from "@/lib/booking.functions";
import { sellerAirbnbUrl } from "@/lib/seller-airbnb-url";
import logoAsset from "@/assets/excursao-brasilia.png.asset.json";
import { HotelPhoto, HotelGallery } from "@/components/HotelGallery";
import { HotelMapPicker } from "@/components/HotelMapPicker";
import { MultiHotelBuilder } from "@/components/MultiHotelBuilder";
import { MultiHotelPriceSummary } from "@/components/MultiHotelPriceSummary";
import { initialMultiHotelStays, multiHotelStayCost, multiHotelBundle, validateMultiHotelStays, type MultiHotelStay } from "@/lib/multi-hotel";
import { TransportPanel } from "@/components/TransportPanel";
import { FlightPicker } from "@/components/FlightPicker";
import { SelectedFlightsSummary } from "@/components/SelectedFlightsSummary";
import { FlightImageImporter } from "@/components/FlightImageImporter";
import type { FlightImageExtraction } from "@/lib/flight-image.functions";
import { groupImageFlightConnections } from "@/lib/flight-image-grouping";
import { paginateHotels } from "@/lib/result-pagination";
import { flightToTransportLeg } from "@/lib/customer-itinerary";
import { restoreProposalFlights, restoreProposalFlightOptions, savedFlightSnapshot, savedFlightOptionsSnapshot, primaryFlightsFromOptions, toggleFlightOption, fullFlightPrice } from "@/lib/proposal-edit-flights";
import { toggleHotelSelection, nextFlightSelectionStep, type ProposalSelectionStep } from "@/lib/proposal-selection";
import { searchFlights } from "@/lib/flights.functions";
import { saveProposal, getEditableProposal } from "@/lib/proposals.functions";
import { normalizeExtraServices } from "@/lib/extra-services";
import { ManagementNav } from "@/components/ManagementNav";
import { Button } from "@/components/ui/button";
import { Calendar as DayPicker } from "@/components/ui/calendar";
import { calendarFirstMonth, calendarOpenMonth, defaultTravelDates, localCalendarDay } from "@/lib/travel-calendar-dates";
import { ptBR } from "react-day-picker/locale";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCitySuggestions } from "@/hooks/use-city-suggestions";
import { useAccess } from "@/components/AccessProvider";
import { getValidAccessToken } from "@/integrations/supabase/session";
import { SignOutButton } from "@/components/AuthScreen";
import { useSellerCommissions } from "@/hooks/use-seller-commissions";
import { CommissionNotice } from "@/components/CommissionNotice";
import { COMMISSION_REQUIRED, requireConfiguredCommissions } from "@/lib/commission-rules";
import { packagePricing, transportCost, emptyCommissions, commissionForSearch, commissionLabel } from "@/lib/package-pricing";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { filterFlightResults, mergeFlights } from "@/lib/flight-results";
import { useIsMobile } from "@/hooks/use-mobile";
import { availablePackageStep, packageSearchKey, parsePackageStep, type PackageStep } from "@/lib/package-flow";
import { MobilePackageHeader, MobilePackageSearching, MobilePackageFooter, MobileHotelTools, MobilePackageHotelCard } from "@/components/MobilePackageFlow";
import { PackageSearchLoader } from "@/components/PackageSearchLoader";
import { getProposalPaymentRules } from "@/lib/settings.functions";
import { customerPackageTotal, DEFAULT_PAYMENT_RULES, installmentQuoteFromCustomerTotal, normalizePaymentRules, rateForInterestFreeInstallments } from "@/lib/payment-rules";

const toD = (iso: string) => new Date(iso + "T12:00");
const isoD = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fmtD = (iso: string) => toD(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
const compactDate = (iso: string) => toD(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

const imageLegToFlight = (
  leg: FlightImageExtraction["legs"][number],
  direction: "out" | "back",
  fallbackDate: string,
  index: number,
  preserveMissing = false,
): Flight => {
  const baggage = {
    ...(leg.baggage.personal != null ? { personal: leg.baggage.personal } : {}),
    ...(leg.baggage.carryOn != null ? { carryOn: leg.baggage.carryOn } : {}),
    ...(leg.baggage.checked != null ? { checked: leg.baggage.checked } : {}),
  };
  const bagParts = [
    leg.baggage.personal === true ? "item pessoal" : "",
    leg.baggage.carryOn === true ? "bagagem de mão" : "",
    leg.baggage.checked === true ? "bagagem despachada" : "",
  ].filter(Boolean);
  return {
    id: `image-${direction}-${Date.now()}-${index}`,
    airline: leg.airline || "Companhia aérea",
    flightNumber: leg.flightNumber || "",
    from: leg.from || "",
    to: leg.to || "",
    departure: leg.departure || "",
    arrival: leg.arrival || "",
    departureDate: leg.departureDate || (preserveMissing ? "" : fallbackDate),
    arrivalDate: leg.arrivalDate || (preserveMissing ? "" : leg.departureDate || fallbackDate),
    duration: leg.duration || "",
    stops: leg.stops || "",
    price: 0,
    savedPriceUnavailable: true,
    travelClass: leg.travelClass || "Econômica",
    fareCategory: leg.fareCategory || undefined,
    baggage,
    bags: bagParts.length ? bagParts.join(" · ") : "Bagagem não informada na imagem",
  };
};

export const Route = createFileRoute("/_authenticated/pacotes")({
  validateSearch: (search: Record<string, unknown>): { code?: string; mode?: "air" | "bus"; etapa?: PackageStep } => ({ ...(typeof search['code'] === "string" && /^[a-z0-9]{6,12}$/.test(search['code']) ? { code: search['code'] } : {}), ...(search['mode'] === "air" || search['mode'] === "bus" ? { mode: search['mode'] } : {}), ...(parsePackageStep(search['etapa']) ? { etapa: parsePackageStep(search['etapa']) } : {}) }),
  head: () => ({
    meta: [
      { title: "Pacotes — Excursão Brasília" },
      { name: "description", content: "Busque hotéis, selecione opções e gere propostas em segundos." },
      { property: "og:title", content: "Pacotes — Excursão Brasília" },
      { property: "og:description", content: "Busque hotéis e gere propostas em segundos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Index,
});

const nav = [["COTAÇÕES", [[Building2, "Pacotes"], [Plane, "Aéreo"], [Bus, "Rodoviário"], [Shield, "Seguros"]]]] as const;

function Index() {
  const { code: editingCode, mode, etapa } = Route.useSearch();
  const navigate = Route.useNavigate();
  const mobile = useIsMobile(1024);
  const searchEpoch = useRef(0);
  const flightSearchKey = useRef("");
  const [searchedKey, setSearchedKey] = useState("");
  const [minimumStars, setMinimumStars] = useState(0);
  const stepTopRef = useRef<HTMLElement>(null);
  const queryClient = useQueryClient();
  const loadEditable = useServerFn(getEditableProposal);
  const access = useAccess();
  const paymentRulesFn = useServerFn(getProposalPaymentRules);
  const paymentRulesQuery = useQuery({
    queryKey: ["proposal-payment-rules"],
    queryFn: () => paymentRulesFn(),
    enabled: access.allowed,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });
  const [ownerId, setOwnerId] = useState<string | undefined>();
  const commissions = useSellerCommissions(ownerId);
  const findHotels = useServerFn(searchHotels);
  const findAirbnb = useServerFn(searchAirbnb);
  const findRateHawk = useServerFn(searchRateHawk);
  const findBooking = useServerFn(searchBooking);
  const refetchBookingQuote = useServerFn(refreshBookingQuote);
  const [s, setS] = useState<Search>(() => ({ destino: "", ...defaultTravelDates(), hospedes: "", rav: 0, interestFreeInstallments: 0 }));
  const [destId, setDestId] = useState("");
  const [cityFocus, setCityFocus] = useState<"origin" | "destination" | null>(null);
  const [chosenOrigin, setChosenOrigin] = useState("");
  const originCities = useCitySuggestions(commissions.ready && cityFocus === "origin" && s.origem !== chosenOrigin ? s.origem ?? "" : "");
  const destinationCities = useCitySuggestions(commissions.ready && cityFocus === "destination" && !destId ? s.destino : "");
  const [roomGuests, setRoomGuests] = useState<RoomOccupancy[]>([{ adults: 2, childAges: [] }]);
  const rooms = roomGuests.length;
  const adults = countAdults(roomGuests);
  const kids = allChildAges(roomGuests);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [airbnbListings, setAirbnbListings] = useState<Hotel[]>([]);
  const [airbnbLoading, setAirbnbLoading] = useState(false);
  const [airbnbError, setAirbnbError] = useState("");
  const [airbnbNextPage, setAirbnbNextPage] = useState<number | undefined>();
  const [airbnbTotal, setAirbnbTotal] = useState(0);
  const [bookingListings, setBookingListings] = useState<Hotel[]>([]);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [bookingWarning, setBookingWarning] = useState("");
  const [bookingQuoteBusy, setBookingQuoteBusy] = useState<string | null>(null);
  const [bookingNextPage, setBookingNextPage] = useState<string | undefined>();
  const [rateHawkResult, setRateHawkResult] = useState<{ sandbox: boolean; quotes: RateHawkQuote[]; error?: string }>();
  const [rateHawkLoading, setRateHawkLoading] = useState(false);
  const [accommodationSource, setAccommodationSource] = useState<"hotel" | "airbnb" | "booking" | "ratehawk">("hotel");
  // Snapshot independente dos resultados visíveis: trocar de aba ou refazer busca não perde seleções.
  const [selectedOffers, setSelectedOffers] = useState<Record<string, Hotel>>({});
  const [gallery, setGallery] = useState<Hotel | null>(null);
  const [hotelMapOpen, setHotelMapOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"asc" | "desc">("asc");
  const [hotelPage, setHotelPage] = useState(1);
  const [sel, setSel] = useState<string[]>([]);
  const [multiMode, setMultiMode] = useState(false);
  const [multiStays, setMultiStays] = useState<MultiHotelStay[]>([]);
  const outboundRef = useRef<HTMLDivElement>(null);
  const returnRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [advanceTo, setAdvanceTo] = useState<ProposalSelectionStep | null>(null);
  const [link, setLink] = useState("");
  const [uploading, setUploading] = useState(false);
  const findFlights = useServerFn(searchFlights);
  type Leg = { list: Flight[]; loading: boolean; error?: string | undefined };
  const empty: Leg = { list: [], loading: false };
  const [outF, setOutF] = useState<Leg>(empty);
  const [backF, setBackF] = useState<Leg>(empty);
  const [destIata, setDestIata] = useState("");
  const [flightQuery, setFlightQuery] = useState("");
  const [flightSort, setFlightSort] = useState<"asc" | "desc">("asc");
  const [directOnly, setDirectOnly] = useState(false);
  const [picking, setPicking] = useState(false);
  const [calMonth, setCalMonth] = useState<Date>(() => calendarOpenMonth());
  const [pickF, setPickF] = useState<{ out?: Flight | undefined; back?: Flight | undefined }>({});
  const [flightOptions, setFlightOptions] = useState<{ out: Flight[]; back: Flight[] }>({ out: [], back: [] });
  const [editLoading, setEditLoading] = useState(false);
  useEffect(() => {
    if (!multiMode) return;
    setMultiStays(previous =>
      previous.length && previous[0]?.checkin === s.checkin && previous[previous.length - 1]?.checkout === s.checkout
        ? previous
        : initialMultiHotelStays(s.checkin, s.checkout)
    );
  }, [multiMode, s.checkin, s.checkout]);
  useEffect(() => {
    if (!mode) return;
    setS(previous => ({ ...previous, transport: makeTransport(mode, previous.destino) }));
  }, [mode]);
  useEffect(() => {
    if (!editingCode) return;
    let alive = true; setEditLoading(true);
    loadEditable({ data: editingCode }).then(row => {
      if (!alive) return;
      const proposal = decodeProposal(row.payload);
      setOwnerId(row.ownerId ?? undefined);
      if (!proposal) throw new Error("Proposta inválida.");
      const restored = proposal.hotels.map((hotel, index) => ({ ...hotel, id: `saved-${index}`, x: 50, y: 50 }));
      if (proposal.s.multiHotelStays?.length) {
        setMultiMode(true);
        setMultiStays(proposal.s.multiHotelStays.map(stay => ({
          ...stay,
          ...(stay.hotel ? { hotel: { ...stay.hotel, x: 50, y: 50 } } : {}),
        })));
      } else {
        setMultiMode(false);
        setMultiStays([]);
      }
      const savedFlights = restoreProposalFlights(proposal.s);
      const savedOptions = restoreProposalFlightOptions(proposal.s);
      setPickF(savedFlights);
      setFlightOptions(savedOptions);
      setOutF({ list: savedOptions.out.length ? savedOptions.out : (savedFlights.out ? [savedFlights.out] : []), loading: false });
      setBackF({ list: savedOptions.back.length ? savedOptions.back : (savedFlights.back ? [savedFlights.back] : []), loading: false });
      setFlightQuery(""); setDirectOnly(false);
      setAccommodationSource(restored[0]?.provider === "airbnb" ? "airbnb" : (restored[0]?.provider === "booking" || restored[0]?.provider === "trivago") ? "booking" : "hotel");
      setHotelPage(1); setQ("");
      setS(proposal.s); setHotels(restored.filter(h => !h.provider || h.provider === "hotel")); setAirbnbListings(restored.filter(h => h.provider === "airbnb")); setBookingListings(restored.filter(h => h.provider === "booking" || h.provider === "trivago")); setSelectedOffers(Object.fromEntries(restored.map(h => [h.id, h]))); setSel(proposal.s.multiHotelStays?.length ? [] : restored.map(h => h.id)); setChosenOrigin(proposal.s.origem ?? "");
      setHasSearched(true);
      setSearchedKey(packageSearchKey(proposal.s, proposal.s.destinationId ?? "", restoreRoomOccupancies(proposal.s.roomOccupancies, proposal.s.rooms ?? 1, proposal.s.adults ?? Number(proposal.s.hospedes.match(/(\d+) hóspede/)?.[1] ?? 2), proposal.s.childAges ?? [])));
      setDestId(proposal.s.destinationId ?? ""); setRoomGuests(restoreRoomOccupancies(proposal.s.roomOccupancies, proposal.s.rooms ?? 1, proposal.s.adults ?? Number(proposal.s.hospedes.match(/(\d+) hóspede/)?.[1] ?? 2), proposal.s.childAges ?? [])); setCalMonth(calendarOpenMonth(new Date(), proposal.s.checkin));
    }).catch(error => { if (alive) setErr(error instanceof Error ? error.message : "Não foi possível abrir a proposta."); }).finally(() => { if (alive) setEditLoading(false); });
    return () => { alive = false; };
  }, [editingCode, loadEditable]);
  const transport = s.transport ?? makeTransport("none", s.destino);
  const pricingSearch: Search = { ...s, roomOccupancies: roomGuests, rooms, adults, childAges: kids, hospedes: `${rooms} quarto · ${adults + kids.length} hóspedes` };
  const effectiveTransport = transport.mode === "bus" && isCaldasNovas(s.destino) ? { ...transport, price: transportCost(pricingSearch) } : transport;
  const savedLegReady = (leg: typeof transport.outbound) => Boolean(editingCode && leg.company && leg.departure && leg.arrival);
  const freshFlights = Boolean(flightOptions.out.length || flightOptions.back.length || pickF.out || pickF.back);
  const outboundReady = Boolean(flightOptions.out.length || pickF.out || (!freshFlights && savedLegReady(transport.outbound)));
  const inboundReady = Boolean(flightOptions.back.length || pickF.back || (!freshFlights && savedLegReady(transport.inbound)));
  const flightsReady = outboundReady && inboundReady;
  const multiReady = multiMode && !validateMultiHotelStays(multiStays, { ...s, rooms });
  const selectionCount = multiMode ? (multiReady ? 1 : 0) : sel.length;
  const requestedStep = etapa ?? (editingCode && hasSearched ? "resumo" : "pesquisa");
  const step = availablePackageStep(requestedStep, { hasSearch: hasSearched, hotelCount: selectionCount, mode: transport.mode, flightsReady });
  const flowActive = mobile && step !== "pesquisa";
  const accommodationLoading = accommodationSource === "hotel" ? loading : accommodationSource === "airbnb" ? airbnbLoading : accommodationSource === "ratehawk" ? rateHawkLoading : bookingLoading;
  const flowLoading = (step === "hoteis" && accommodationLoading) || (step === "voos" && transport.mode === "air" && (outF.loading || backF.loading));
  const packageSearching = hasSearched && (
    accommodationLoading ||
    (transport.mode === "air" && (outF.loading || backF.loading))
  );
  const goStep = useCallback((next: PackageStep, replace = false) => { void navigate({ search: previous => ({ ...previous, etapa: next === "pesquisa" ? undefined : next }), replace, resetScroll: true }); }, [navigate]);
  const searchKey = packageSearchKey(s, destId, roomGuests);
  useEffect(() => {
    if (!searchedKey || searchedKey === searchKey || editLoading) return;
    searchEpoch.current += 1; flightSearchKey.current = "";
    setHasSearched(false); setSearchedKey(""); setLoading(false); setAirbnbLoading(false); setBookingLoading(false); setRateHawkLoading(false); setRateHawkResult(undefined);
    setHotels([]); setAirbnbListings([]); setBookingListings([]); setBookingNextPage(undefined); setSelectedOffers({}); setSel([]);
    setOutF({ list: [], loading: false }); setBackF({ list: [], loading: false }); setPickF({}); setFlightOptions({ out: [], back: [] });
    setS(previous => previous.transport?.mode === "air" ? { ...previous, transport: makeTransport("air", previous.destino) } : previous);
    setDestIata(""); setFlightQuery("");
    setLink(""); setErr("");
  }, [searchKey, searchedKey, editLoading]);
  useEffect(() => {
    if (mobile && !editLoading && etapa && etapa !== step) goStep(step, true);
  }, [mobile, editLoading, etapa, step, goStep]);
  useEffect(() => {
    if (!mobile || step === "pesquisa") return;
    window.scrollTo({ top: 0, behavior: "instant" });
    stepTopRef.current?.focus({ preventScroll: true });
  }, [mobile, step]);
  useEffect(() => {
    if (!advanceTo || (mobile && advanceTo !== "summary" && step !== "voos")) return;
    const target = advanceTo === "out" ? outboundRef.current : advanceTo === "back" ? returnRef.current : summaryRef.current;
    if (!target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    setAdvanceTo(null);
  }, [advanceTo, mobile, step]);

  const changeDestination = (destination: string) => {
    // Supplier prices belong to a destination: never reuse an old city's hotel quotation.
    setMultiStays(previous => previous.map(stay => ({ checkin: stay.checkin, checkout: stay.checkout })));
    setS(previous => {
      const current = previous.transport;
      const changedCity = previous.destino.split(",")[0] !== destination.split(",")[0];
      return { ...previous, destino: destination, transport: current && changedCity && (isCaldasNovas(destination) !== isCaldasNovas(previous.destino) || current.standard) ? makeTransport(current.mode, destination) : current ?? makeTransport("none", destination) };
    });
  };
  useEffect(() => { setLink(""); }, [s, roomGuests, commissions.data?.updatedAt]);
  const nights = nightsBetween(s.checkin, s.checkout);
  const hosp = `${rooms} quarto${rooms > 1 ? "s" : ""} · ${adults + kids.length} hóspede${adults + kids.length > 1 ? "s" : ""}`;

  const changeRoomGuests = (next: RoomOccupancy[]) => {
    searchEpoch.current += 1; flightSearchKey.current = "";
    setLoading(false); setAirbnbLoading(false); setBookingLoading(false); setRateHawkLoading(false); setRateHawkResult(undefined);
    setRoomGuests(next);
    // Existing supplier prices were for the old room allocation.
    setHotels([]); setAirbnbListings([]); setBookingListings([]); setBookingNextPage(undefined);
    setOutF({ list: [], loading: false }); setBackF({ list: [], loading: false }); setPickF({}); setFlightOptions({ out: [], back: [] });
    // A selected flight fare may belong to a different number of passengers.
    setS(previous => previous.transport?.mode === "air"
      ? { ...previous, transport: makeTransport("air", previous.destino) } : previous);
    setSel([]); setSelectedOffers({}); setGallery(null);
    setMultiStays(previous => previous.map(stay => ({ checkin: stay.checkin, checkout: stay.checkout })));
    setHasSearched(false); setLink(""); setHotelPage(1); setErr("");
  };

  const fetchAirbnbListings = async (page = 1) => {
    const epoch = searchEpoch.current;
    if (!commissions.ready) { setAirbnbError(COMMISSION_REQUIRED); return; }
    if (!access.allowed) { setAirbnbError("Seu acesso precisa ser liberado pelo administrador."); return; }
    if (!s.destino.trim()) { setAirbnbError("Escolha um destino antes de buscar Airbnb."); return; }
    if (s.checkout <= s.checkin) { setAirbnbError("A data de volta precisa ser posterior à de ida."); return; }
    setAirbnbLoading(true);
    setAirbnbError("");
    try {
      const accessToken = await getValidAccessToken();
      const result = await findAirbnb({ data: {
        destination: s.destino, checkin: s.checkin, checkout: s.checkout, adults: adults + kids.length, page, accessToken,
      } });
      if (epoch !== searchEpoch.current) return;
      if (result.error) { setAirbnbError(result.error); return; }
      setAirbnbListings(previous => page === 1 ? result.listings : [
        ...previous, ...result.listings.filter(item => !previous.some(known => known.id === item.id)),
      ]);
      setAirbnbNextPage(result.nextPage);
      setAirbnbTotal(result.totalResults);
      setHotelPage(1);
    } catch (error) {
      if (epoch !== searchEpoch.current) return;
      setAirbnbError(error instanceof Error ? error.message : "Não foi possível consultar a GeckoAPI.");
    } finally { if (epoch === searchEpoch.current) setAirbnbLoading(false); }
  };

  const openAirbnb = () => {
    setAccommodationSource("airbnb");
    setHotelPage(1); setQ("");
    if (!airbnbListings.length && !airbnbLoading) void fetchAirbnbListings(1);
  };

  const fetchBookingListings = async (cursor?: string) => {
    const epoch = searchEpoch.current;
    if (!commissions.ready) { setBookingError(COMMISSION_REQUIRED); return; }
    if (!access.allowed) { setBookingError("Seu acesso precisa ser liberado pelo administrador."); return; }
    if (rooms > 1) {
      setBookingError("A API do Booking não permite informar a distribuição de adultos e crianças por quarto. Para vários quartos, use Hotéis.");
      return;
    }
    if (!s.destino.trim()) { setBookingError("Informe uma cidade ou região para buscar no Booking."); return; }
    if (s.checkout <= s.checkin) { setBookingError("A data de volta precisa ser posterior à de ida."); return; }
    setBookingLoading(true); setBookingError(""); setBookingWarning("");
    try {
      const result = await findBooking({ data: {
        location: s.destino, checkinDate: s.checkin, checkoutDate: s.checkout,
        numAdults: adults, numChildren: kids.length, childAges: kids, numRooms: 1, cursor,
      } });
      if (epoch !== searchEpoch.current) return;
      // Keep next group available if some hotels could not be quoted.
      setBookingNextPage(result.nextPage);
      setBookingWarning(result.warning ?? "");
      if (result.error && !result.listings.length) { setBookingError(result.error); return; }
      if (result.error) setBookingWarning(result.error);
      setBookingListings(previous => !cursor ? result.listings :
        [...previous, ...result.listings.filter(h => !previous.some(known => known.id === h.id))]);
      setHotelPage(1);
    } catch (error) {
      if (epoch !== searchEpoch.current) return;
      setBookingError(error instanceof Error ? error.message : "Não foi possível consultar o Booking.");
    } finally { if (epoch === searchEpoch.current) setBookingLoading(false); }
  };

  const retryBookingHotel = async (hotel: Hotel) => {
    if (!commissions.ready) { setErr(COMMISSION_REQUIRED); return; }
    if (!hotel.providerListingId || bookingQuoteBusy) return;
    if (rooms > 1) { setBookingError("Booking não aceita ocupação individual de vários quartos. Use Hotéis."); return; }
    const epoch = searchEpoch.current;
    setBookingQuoteBusy(hotel.id);
    try {
      const quote = await refetchBookingQuote({ data: {
        listingId: hotel.providerListingId,
        checkinDate: s.checkin, checkoutDate: s.checkout,
        numAdults: adults, numChildren: kids.length, childAges: kids, numRooms: 1,
      } });
      if (epoch !== searchEpoch.current) return;
      setBookingListings(previous => previous.map(h => {
        if (h.id !== hotel.id) return h;
        if (quote.error || quote.total === undefined || quote.nightly === undefined) {
          return { ...h, quoteError: quote.error || "Tarifa não disponível." };
        }
        return { ...h, total: quote.total, nightly: quote.nightly,
          supplierName: quote.supplierName, room: quote.room || h.room,
          quoteError: undefined, totalEstimated: true, priceConfirmed: false };
      }));
    } catch (error) {
      if (epoch !== searchEpoch.current) return;
      setBookingListings(previous => previous.map(h => h.id === hotel.id
        ? { ...h, quoteError: error instanceof Error ? error.message : "Falha na consulta." } : h));
    } finally { setBookingQuoteBusy(null); }
  };

  const fetchRateHawk = async () => {
    if (rateHawkLoading) return;
    if (!access.allowed || !commissions.ready) return;
    if (!s.destino.trim() || s.checkout <= s.checkin) {
      setRateHawkResult({ sandbox: true, quotes: [], error: "Confira o destino e as datas da hospedagem." });
      return;
    }
    const epoch = searchEpoch.current;
    setRateHawkLoading(true); setRateHawkResult(undefined);
    try {
      const result = await findRateHawk({ data: { destination: s.destino, checkin: s.checkin,
        checkout: s.checkout, rooms: roomGuests } });
      if (epoch === searchEpoch.current) setRateHawkResult(result);
    } catch {
      if (epoch === searchEpoch.current) setRateHawkResult({ sandbox: true, quotes: [], error: "Não foi possível consultar a RateHawk." });
    } finally { if (epoch === searchEpoch.current) setRateHawkLoading(false); }
  };
  const openRateHawk = () => {
    setAccommodationSource("ratehawk"); setHotelPage(1); setQ("");
    if (!rateHawkResult && !rateHawkLoading) void fetchRateHawk();
  };
  const addRateHawkQuote = (quote: RateHawkQuote) => {
    if (rateHawkResult?.sandbox !== false || quote.currency !== "BRL" || quote.amount <= 0) return;
    const id = `ratehawk-${quote.id}`;
    const offer: Hotel = { id, hotelId: quote.hid, provider: "ratehawk", supplierName: "RateHawk",
      name: quote.name, address: quote.address, stars: 0, image: quote.photos[0] ?? "", images: quote.photos, room: quote.room,
      total: quote.amount, nightly: quote.amount / Math.max(1, nights),
      x: 50, y: 50, totalEstimated: true, priceConfirmed: false };
    setLink("");
    setSelectedOffers(previous => ({ ...previous, [id]: offer }));
    setSel(previous => previous.includes(id) ? previous : [...previous, id]);
  };

  const startFlightSearch = (force = false) => {
    if (!commissions.ready) { setErr(COMMISSION_REQUIRED); return; }
    const key = `${searchKey}:${destIata}`;
    if (!force && flightSearchKey.current === key) return;
    if (flightSearchKey.current && flightSearchKey.current !== key) {
      setPickF({});
      setS(previous => ({ ...previous, transport: makeTransport("air", previous.destino) }));
    }
    flightSearchKey.current = key;
    const epoch = searchEpoch.current;
    const from = iataOf(s.origem) || cityIata(s.origem ?? ""), to = iataOf(destIata) || cityIata(destIata) || cityIata(s.destino);
    if (!from || !to) {
      setOutF({ list: [], loading: false, error: "Não reconheci os aeroportos. Confira a origem da pesquisa e o aeroporto de destino." });
      setBackF({ list: [], loading: false }); return;
    }
    const run = (a: string, b: string, date: string, set: React.Dispatch<React.SetStateAction<Leg>>) => {
      set(previous => ({ ...previous, loading: true, error: undefined }));
      getValidAccessToken()
        .then(accessToken => findFlights({ data: { from: a, to: b, date, adults, children: kids.length, accessToken } }))
        .then(result => { if (epoch === searchEpoch.current) set(previous => ({ list: mergeFlights(previous.list, result.flights), loading: false, error: result.error ?? (!result.flights.length ? "Nenhuma nova opção disponível na API. Os voos salvos continuam visíveis." : undefined) })); })
        .catch(error => { if (epoch === searchEpoch.current) set(previous => ({ ...previous, loading: false, error: error instanceof Error ? error.message : "Não foi possível buscar os voos." })); });
    };
    run(from, to, s.checkin, setOutF); run(to, from, s.checkout, setBackF);
  };

  const buscar = async () => {
    if (multiMode) {
      if (!commissions.ready) { setErr(COMMISSION_REQUIRED); return; }
      if (!access.allowed) { setErr("Seu acesso precisa ser liberado pelo administrador."); return; }
      if (s.checkout <= s.checkin || !multiStays.length) { setErr("O modo Multi-hotel precisa de pelo menos duas noites e datas válidas."); return; }
      if (!s.destino.trim()) { setErr("Escolha um destino antes de buscar os hotéis."); return; }
      if (rooms < 1 || roomGuests.some(r => r.adults < 1)) { setErr("Cada quarto precisa de pelo menos um adulto."); return; }
      searchEpoch.current += 1;
      setHasSearched(true); setSearchedKey(searchKey);
      setErr(""); setLink("");
      if (mobile) goStep("hoteis");
      if (transport.mode === "air") startFlightSearch(true);
      return;
    }
    if (!commissions.ready) { setErr(COMMISSION_REQUIRED); return; }
    if (!access.allowed) { setErr("Seu acesso precisa ser liberado pelo administrador."); return; }
    if (s.checkout <= s.checkin) { setErr("A data de volta precisa ser posterior à de ida."); return; }
    if (s.destino.trim() && accommodationSource === "hotel" && !destId && transport.mode === "air") {
      // Hotel lookup unavailable or destination not picked: still search flights by city name.
      searchEpoch.current += 1;
      setHasSearched(true); setSearchedKey(searchKey); setHotels([]);
      setErr("Hotéis indisponíveis para este destino agora. Mostrando apenas os voos.");
      if (mobile) goStep("voos"); else startFlightSearch(true);
      return;
    }
    if (!s.destino.trim() || (accommodationSource === "hotel" && !destId)) { setErr("Escolha um destino da lista de sugestões."); return; }
    if (rooms < 1 || roomGuests.some(r => r.adults < 1)) { setErr("Cada quarto precisa ter pelo menos um adulto."); return; }
    searchEpoch.current += 1;
    const epoch = searchEpoch.current;
    setHasSearched(true); setSearchedKey(searchKey);
    setErr(""); setLink(""); setHotelPage(1); setQ(""); setMinimumStars(0);
    if (mobile) goStep("hoteis");
    if (!mobile && transport.mode === "air") startFlightSearch(true);
    if (accommodationSource === "airbnb") { await fetchAirbnbListings(1); return; }
    if (accommodationSource === "ratehawk") { await fetchRateHawk(); return; }
    if (accommodationSource === "booking") { await fetchBookingListings(); return; }
    if (nights > 30) { setErr("A PassHub permite no máximo 30 noites. Divida a viagem em períodos Multi-hotel."); return; }
    setLoading(true);
    try {
      const accessToken = await getValidAccessToken();
      const result = await findHotels({ data: { accessToken, destinationId: destId, checkinDate: s.checkin, nights, adults, childAges: kids, rooms, roomOccupancies: roomGuests, rav: 0 } });
      if (epoch !== searchEpoch.current) return;
      const selectedSaved = Object.values(selectedOffers).filter(h => !h.provider || h.provider === "hotel");
      setHotels([...selectedSaved, ...result.hotels.filter(h => !selectedSaved.some(saved => saved.id === h.id))]);
      if (result.error) setErr(result.error); else if (!result.hotels.length) setErr("Nenhum hotel encontrado para essa busca. Tente outras datas ou outro destino.");
    } catch (error) { if (epoch === searchEpoch.current) setErr(error instanceof Error ? error.message : "Não foi possível buscar os hotéis."); }
    finally { if (epoch === searchEpoch.current) setLoading(false); }
  };
  const nextStep = () => {
    if (!commissions.ready) { setErr(COMMISSION_REQUIRED); return; }
    if (!selectionCount) { if (multiMode) setErr(validateMultiHotelStays(multiStays, { ...s, rooms }) || "Complete todas as hospedagens."); return; }
    if (step === "hoteis") {
      if (transport.mode === "air") startFlightSearch();
      goStep(transport.mode === "none" ? "resumo" : "voos");
    } else if (step === "voos" && (transport.mode !== "air" || flightsReady)) goStep("resumo");
  };
  const previousStep = () => { const previous = step === "resumo" ? (transport.mode === "none" ? "hoteis" : "voos") : step === "voos" ? "hoteis" : "pesquisa"; if (previous === "voos" && transport.mode === "air") startFlightSearch(); goStep(previous); };

  const displayedAccommodations = accommodationSource === "hotel" ? hotels : accommodationSource === "airbnb" ? airbnbListings : accommodationSource === "booking" ? bookingListings : [];
  const list = useMemo(() => displayedAccommodations.filter(h => (h.name ?? "").toLowerCase().includes(q.toLowerCase()) && (!mobile || minimumStars === 0 || h.stars >= minimumStars)).sort((a, b) => {
    const aPriced = a.total > 0, bPriced = b.total > 0;
    if (aPriced !== bPriced) return aPriced ? -1 : 1;
    if (!aPriced && !bPriced) return a.name.localeCompare(b.name, "pt-BR");
    return sort === "asc" ? a.total - b.total : b.total - a.total;
  }), [displayedAccommodations, q, sort, mobile, minimumStars]);
  const hotelResults = paginateHotels(list, hotelPage);
  const outboundResults = filterFlightResults(outF.list, flightQuery, directOnly, flightSort);
  const returnResults = filterFlightResults(backF.list, flightQuery, directOnly, flightSort);
  const applyFlightImage = (sourceDirection: "out" | "back", data: FlightImageExtraction) => {
    const assignments: { direction: "out" | "back"; flight: Flight }[] = [];
    const used = new Set<"out" | "back">();

    const imported = groupImageFlightConnections(data.legs);
    imported.forEach(({ leg, connections, connectionDetails }, index) => {
      let direction: "out" | "back";
      if (leg.direction === "out" || leg.direction === "back") direction = leg.direction;
      else if (data.source === "local" || !used.has(sourceDirection)) direction = sourceDirection;
      else direction = sourceDirection === "out" ? "back" : "out";
      if (data.source !== "local" && used.has(direction) && leg.direction === "unknown" && imported.length > 1) {
        const other = direction === "out" ? "back" : "out";
        if (!used.has(other)) direction = other;
      }
      if (used.has(direction)) return;
      used.add(direction);
      assignments.push({
        direction,
        flight: {
          ...imageLegToFlight(leg, direction, direction === "out" ? s.checkin : s.checkout, index, data.source === "local"),
          connections,
          connectionDetails,
        },
      });
    });

    if (!assignments.length) {
      setErr("A IA não encontrou dados suficientes de voo nessa imagem.");
      return;
    }

    let nextOptions = { ...flightOptions, out: [...flightOptions.out], back: [...flightOptions.back] };
    for (const item of assignments) {
      if (!nextOptions[item.direction].some(f => f.id === item.flight.id)) nextOptions[item.direction].push(item.flight);
    }
    const next = primaryFlightsFromOptions(nextOptions);
    setFlightOptions(nextOptions);
    setPickF(next);
    setLink("");
    setErr("");

    for (const item of assignments) {
      if (item.direction === "out") setOutF(prev => ({ ...prev, list: [item.flight, ...prev.list.filter(f => f.id !== item.flight.id)] }));
      else setBackF(prev => ({ ...prev, list: [item.flight, ...prev.list.filter(f => f.id !== item.flight.id)] }));
    }

    setS(prev => {
      const t = prev.transport ?? makeTransport("air", prev.destino);
      const cleared = { company: "", departure: "", arrival: "" };
      const primary = assignments[0]?.flight;
      return {
        ...prev,
        selectedFlights: savedFlightSnapshot(next),
        selectedFlightOptions: savedFlightOptionsSnapshot(nextOptions),
        transport: {
          ...t,
          mode: "air",
          outbound: next.out ? flightToTransportLeg(next.out) : cleared,
          inbound: next.back ? flightToTransportLeg(next.back) : cleared,
          price: data.totalPrice != null ? data.totalPrice : (t.price ?? 0),
          travelClass: primary?.travelClass || t.travelClass,
          bags: primary?.bags || t.bags,
        },
      };
    });

    const target = assignments.some(item => item.direction === "out") ? outboundRef.current : returnRef.current;
    window.setTimeout(() => target?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const flightImageField = (which: "out" | "back") => <div className="mb-3 flex flex-wrap items-start gap-2">
    <FlightImageImporter direction={which} onImported={data => applyFlightImage(which, data)} />
  </div>;

  const toggle = (id: string) => { const offer = selectedOffers[id] ?? [...hotels, ...airbnbListings, ...bookingListings].find(h => h.id === id); if (!offer || (offer.provider === "booking" && offer.total <= 0)) return; setLink(""); setSelectedOffers(previous => { const next = { ...previous }; if (next[id]) delete next[id]; else next[id] = { ...offer, provider: offer.provider ?? "hotel" }; return next; }); setSel(previous => toggleHotelSelection(previous, id)); if (!mobile && sel.length === 0 && transport.mode === "air") setAdvanceTo("out"); };
  const updateSelectedOffer = (id: string, updater: (offer: Hotel) => Hotel) => {
    setSelectedOffers(previous => previous[id] ? { ...previous, [id]: updater(previous[id]) } : previous);
    setHotels(previous => previous.map(offer => offer.id === id ? updater(offer) : offer));
    setAirbnbListings(previous => previous.map(offer => offer.id === id ? updater(offer) : offer));
    setBookingListings(previous => previous.map(offer => offer.id === id ? updater(offer) : offer));
  };
  const saveProp = useServerFn(saveProposal);
  const [saving, setSaving] = useState(false);
  const [clientNameError, setClientNameError] = useState("");
  const copyProposalMessage = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(textarea);
        return copied;
      } catch {
        return false;
      }
    }
  };

  const blackCampaignOpen = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) === "2026-11-27";
  const blackFriday = !!s.blackFriday && (blackCampaignOpen || !!editingCode);
  const gerar = async () => {
    if (multiMode) {
      const multiError = validateMultiHotelStays(multiStays, { ...s, rooms });
      if (multiError) { setErr(multiError); return; }
    }
    if (!commissions.ready) { setErr(COMMISSION_REQUIRED); return; }
    if (transport.mode === "air" && !flightsReady) {
      setErr("Selecione os voos de ida e volta antes de salvar a proposta.");
      if (mobile) goStep("voos");
      else outboundRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const clientName = blackFriday ? "Black Friday" : s.cliente?.trim();
    if (!clientName) {
      setClientNameError("Preencha o nome do cliente para gerar a proposta.");
      return;
    }
    setClientNameError("");
    setErr("");
    const pendingRoomTotal = (multiMode ? multiStays.map(stay => stay.hotel) : sel.map(id => selectedOffers[id])).find(h => h && needsRoomTotalConfirmation(h, rooms));
    if (pendingRoomTotal) {
      setErr(`Confira e informe o valor total de todos os ${rooms} quartos de ${pendingRoomTotal.name} antes de gerar a proposta.`);
      summaryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const pendingBooking = (multiMode ? multiStays.map(stay => stay.hotel) : sel.map(id => selectedOffers[id])).find(h => (h?.provider === "booking" || h?.provider === "trivago" || h?.provider === "ratehawk") && !h.priceConfirmed);
    if (pendingBooking) {
      setErr(`Confirme o custo total de ${pendingBooking.name} com o fornecedor antes de gerar a proposta. Confira taxas e disponibilidade no anúncio.`);
      summaryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setSaving(true);
    try {
      const chosen = (multiMode ? [multiHotelBundle(multiStays)] : sel.map(id => selectedOffers[id]).filter((h): h is Hotel => Boolean(h)))
        .map(({ id: _i, x: _x, y: _y, ...h }) => ({ ...h, name: h.name.slice(0, 120), extras: normalizeExtraServices(h.extras, h.name) }));
      const fresh = await commissions.refetch();
      if (fresh.error || !fresh.data) throw new Error("Não foi possível verificar as comissões. Tente novamente.");
      const confirmed = requireConfiguredCommissions(fresh.data, commissions.data?.updatedAt ?? "");
      const { extras: _extras, telefone: _telefone, email: _email, ...proposalSearch } = s;
      const { code } = await saveProp({ data: { commissionUpdatedAt: confirmed.updatedAt!, ...(editingCode ? { code: editingCode } : {}), payload: encodeProposal({ s: { ...proposalSearch, blackFriday, ...(multiMode ? { extras: normalizeExtraServices(s.extras, "a proposta") } : {}), rav: 0, cliente: clientName, hospedes: hosp, destinationId: destId, rooms, adults, childAges: kids, roomOccupancies: roomGuests, selectedFlights: savedFlightSnapshot(pickF), selectedFlightOptions: savedFlightOptionsSnapshot(flightOptions),
        multiHotelStays: multiMode ? multiStays.map(stay => ({ checkin: stay.checkin, checkout: stay.checkout, ...(stay.hotel ? { hotel: { ...stay.hotel } } : {}) })) : undefined }, hotels: chosen }) } });
      const url = `${window.location.origin}/p/${code}`;
      setLink(url);
      const destinationName = (s.destino.split(",")[0] || s.destino).trim();
      const message = blackFriday ? [
        "🖤 *BLACK FRIDAY | EXCURSÃO BRASÍLIA*",
        `✈️ *${destinationName}*`,
        `📅 ${fmtD(s.checkin)} a ${fmtD(s.checkout)} · ${nights} noites`,
        `👥 ${hosp}`,
        ...(s.origem ? [`📍 Saída: ${s.origem.split(",")[0]}`] : []),
        ...(transport.mode === "air" ? ["✅ Passagem aérea incluída"] : transport.mode === "bus" ? ["✅ Transporte rodoviário incluído"] : []),
        "✅ Hospedagem incluída",
        ...(multiMode ? multiStays.flatMap(stay => stay.hotel ? [`🏨 ${stay.hotel.name} (${fmtD(stay.checkin)} a ${fmtD(stay.checkout)})`] : []) : chosen.map(h => `🏨 ${h.name}`)),
        "", "Confira as ofertas, valores e formas de pagamento:", url, "", "Valores sujeitos à disponibilidade e confirmação.", "Excursão Brasília 💙",
      ].join("\n") : [
        `Olá, ${clientName}! ✈️`,
        "",
        `Preparamos sua proposta de viagem para *${destinationName}*.`,
        `Período: ${fmtD(s.checkin)} a ${fmtD(s.checkout)}.`,
        "",
        "Confira todos os detalhes, opções e valores no link abaixo:",
        url,
        "",
        "Qualquer dúvida, estamos à disposição. 💙",
        "Excursão Brasília",
      ].join("\n");
      const copied = await copyProposalMessage(message);
      if (!copied) setErr("A proposta foi gerada, mas o navegador não permitiu copiar automaticamente. Copie o link manualmente.");
      queryClient.invalidateQueries({ queryKey: ["proposal-board"] }); queryClient.invalidateQueries({ queryKey: ["settings"] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não foi possível gerar a proposta.");
      summaryRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } finally { setSaving(false); }
  };
  const choose = (k: "out" | "back", f: Flight) => {
    const nextOptions = toggleFlightOption(flightOptions, k, f);
    const next = primaryFlightsFromOptions(nextOptions);
    setFlightOptions(nextOptions);
    setPickF(next);
    setLink("");
    setS(prev => {
      const t = prev.transport ?? makeTransport("air", prev.destino);
      const cleared = { company: "", departure: "", arrival: "" };
      const primary = next[k] ?? next.out ?? next.back;
      return {
        ...prev,
        selectedFlights: savedFlightSnapshot(next),
        selectedFlightOptions: savedFlightOptionsSnapshot(nextOptions),
        transport: {
          ...t,
          outbound: next.out ? flightToTransportLeg(next.out) : cleared,
          inbound: next.back ? flightToTransportLeg(next.back) : cleared,
          price: fullFlightPrice(next),
          travelClass: primary?.travelClass || t.travelClass,
          bags: primary?.bags || t.bags,
        },
      };
    });
    setErr("");
  };
  const field = "package-search-control flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm";

  return <div className={`workspace-layout package-workspace ${mobile ? `mobile-step-${step}` : ""} ${flowActive ? `package-mobile-flow mobile-step-${step} ${flowLoading ? "package-search-pending" : ""}` : ""} flex min-h-screen bg-background font-sans text-foreground`}><ManagementNav current="packages" /><main ref={stepTopRef} tabIndex={-1} className="min-w-0 flex-1 p-3 outline-none md:p-6">
    <CommissionNotice query={commissions} />
    {flowActive && commissions.ready && <MobilePackageHeader step={step} mode={transport.mode} destination={s.destino} dates={`${compactDate(s.checkin)} – ${compactDate(s.checkout)}`} guests={`${adults + kids.length} hóspedes${rooms > 1 ? ` · ${rooms} quartos` : ""}`} onBack={previousStep} onStep={next => { if (next === "voos" && transport.mode === "air") startFlightSearch(); goStep(next); }} />}
    {flowActive && commissions.ready && flowLoading && <MobilePackageSearching kind={step === "hoteis" ? "hotels" : "flights"} destination={s.destino} dates={`${compactDate(s.checkin)} – ${compactDate(s.checkout)}`} guests={`${adults + kids.length} hóspedes${rooms > 1 ? ` · ${rooms} quartos` : ""}`} />}

    {editingCode && <div className="mb-4 flex items-center justify-between gap-3 border-b border-border pb-4"><h1 className="font-semibold">{editLoading ? "Abrindo proposta…" : "Editar proposta"} · {editingCode}</h1><Button variant="outline" asChild><Link to="/vendedor" search={{ q: "" }}>Voltar às propostas</Link></Button></div>}
    <section aria-label="Busca de pacotes" className="package-search-compact"><div className="package-search-heading"><span>Pacotes de viagens</span><small>Encontre a melhor opção para seu cliente</small></div><div className="package-search-fields grid grid-cols-2 gap-3 rounded-2xl border border-border bg-card p-3 md:grid-cols-2 2xl:grid-cols-[1.4fr_1.6fr_1.4fr_1.3fr_1.1fr_auto] md:items-end">
      <div className="relative col-span-2 text-sm md:col-span-1"><label htmlFor="origin-city">Origem</label><div className={field + " mt-2"}><Plane className="h-4 w-4" /><input id="origin-city" autoComplete="off" placeholder="Ex.: Brasília (BSB)" className="min-w-0 w-full bg-transparent outline-none" value={s.origem ?? ""} onFocus={() => setCityFocus("origin")} onBlur={() => setCityFocus(null)} onChange={e => { setChosenOrigin(""); setS({ ...s, origem: e.target.value }); }} /></div>{cityFocus === "origin" && (originCities.loading || originCities.error || originCities.items.length > 0) && <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-border bg-card shadow-lg">{originCities.loading && <p className="flex items-center gap-2 px-4 py-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Buscando cidades…</p>}{originCities.error && <p className="px-4 py-2 text-destructive">{originCities.error}</p>}{originCities.items.map((d, i) => <Button variant="ghost" type="button" key={d.id + i} onMouseDown={e => e.preventDefault()} onClick={() => { setChosenOrigin(d.name); setS(prev => ({ ...prev, origem: d.name })); setCityFocus(null); }} className="h-auto w-full justify-start whitespace-normal rounded-none px-4 py-2 text-left"><span className="text-[10px] text-muted-foreground">{d.type}</span>{d.name}</Button>)}</div>}</div>
      <div className="relative col-span-2 text-sm md:col-span-1"><label htmlFor="destination-city">Destino</label><div className={field + " mt-2"}><MapPin className="h-4 w-4" /><input id="destination-city" autoComplete="off" disabled={uploading} placeholder="Cidade ou região" className="min-w-0 w-full bg-transparent outline-none" value={s.destino} onFocus={() => setCityFocus("destination")} onBlur={() => setCityFocus(null)} onChange={e => { setDestId(""); changeDestination(e.target.value); }} /></div>{cityFocus === "destination" && (destinationCities.loading || destinationCities.error || destinationCities.items.length > 0) && <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-border bg-card shadow-lg">{destinationCities.loading && <p className="flex items-center gap-2 px-4 py-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Buscando cidades…</p>}{destinationCities.error && <p className="px-4 py-2 text-destructive">{destinationCities.error}</p>}{destinationCities.items.map((d, i) => <Button variant="ghost" type="button" key={d.id + i} disabled={uploading} onMouseDown={e => e.preventDefault()} onClick={() => { setDestId(d.id); changeDestination(d.name); setCityFocus(null); }} className="h-auto w-full justify-start whitespace-normal rounded-none px-4 py-2 text-left"><span className="text-[10px] text-muted-foreground">{d.type}</span>{d.name}</Button>)}</div>}</div>
      <div className="col-span-2 text-sm md:col-span-1"><label htmlFor="package-travel-dates">Ida e volta</label><Popover onOpenChange={open => { if (open) { setCalMonth(calendarOpenMonth(new Date(), s.checkin)); setPicking(false); } }}><PopoverTrigger asChild><button id="package-travel-dates" type="button" className={field + " mt-2 w-full text-left"}><Calendar className="h-4 w-4" />{fmtD(s.checkin)} → {fmtD(s.checkout)}</button></PopoverTrigger><PopoverContent className="w-auto p-0" align="start"><DayPicker mode="range" locale={ptBR} numberOfMonths={2} month={calMonth} onMonthChange={setCalMonth} disabled={{ before: localCalendarDay(new Date()) }} selected={{ from: toD(s.checkin), to: picking ? undefined : toD(s.checkout) }} onSelect={(_r, day) => { if (!day) return; if (!picking || day <= toD(s.checkin)) { setS(prev => ({ ...prev, checkin: isoD(day), checkout: isoD(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)) })); setPicking(true); return; } setS(prev => ({ ...prev, checkout: isoD(day) })); setPicking(false); }} className="pointer-events-auto p-3" /><p className="px-3 pb-3 text-xs text-muted-foreground">{picking ? "Agora clique no dia da volta." : "Clique na ida e depois na volta."} {nights} {nights === 1 ? "noite" : "noites"}.</p></PopoverContent></Popover></div>
      <RoomOccupancyPicker value={roomGuests} onChange={changeRoomGuests} summary={hosp} />
      <label className="col-span-2 text-sm md:col-span-1">Transporte<div className={field + " mt-2"}><select aria-label="Transporte" disabled={uploading} className="min-w-0 w-full bg-transparent outline-none" value={transport.mode} onChange={e => setS(previous => ({ ...previous, transport: makeTransport(e.target.value as TransportMode, previous.destino) }))}><option value="none">Sem transporte</option><option value="air">Aéreo</option><option value="bus">Ônibus</option></select></div></label>
      <button onClick={buscar} disabled={!commissions.ready || packageSearching || editLoading} className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground hover:opacity-90 disabled:opacity-60 md:col-span-1"><SearchIcon className="h-4 w-4" /> {packageSearching ? "BUSCANDO..." : "BUSCAR PACOTES"}</button>
      <button type="button" aria-pressed={multiMode} disabled={editLoading} onClick={() => {
        const enabled = !multiMode;
        if (enabled && nightsBetween(s.checkin, s.checkout) < 2) { setErr("O Multi-hotel precisa de pelo menos duas noites."); return; }
        setMultiMode(enabled);
        setMultiStays(enabled ? initialMultiHotelStays(s.checkin, s.checkout) : []);
        setSel([]); setSelectedOffers({}); setHasSearched(false); setSearchedKey(""); setLink(""); setErr("");
      }} className={`col-span-full flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition ${multiMode ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "border-border bg-card hover:border-primary/40"}`}>
        <span className="flex min-w-0 items-center gap-3"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${multiMode ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"}`}><Building2 className="h-4 w-4" /></span><span><strong className="block">Multi-hotel</strong><span className="text-xs text-muted-foreground">Dividir a viagem entre dois ou mais hotéis com datas e tarifas próprias</span></span></span>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${multiMode ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{multiMode ? "ATIVADO" : "ATIVAR"}</span>
      </button>
    </div></section>
    {err && <div role="alert" className="mt-3 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{err}{flowActive && step === "hoteis" && <button type="button" onClick={() => void buscar()} disabled={accommodationLoading} className="mt-2 block min-h-11 font-semibold underline">Tentar novamente</button>}</div>}
    {packageSearching && commissions.ready && !flowActive && <PackageSearchLoader air={transport.mode === "air"} />}
    {hasSearched && commissions.ready && !packageSearching && <div className={`package-results-grid mt-6 grid grid-cols-1 items-start gap-6 ${multiMode ? "xl:grid-cols-[minmax(380px,1.15fr)_minmax(330px,.85fr)]" : transport.mode === "air" ? "xl:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[minmax(340px,.6fr)_minmax(0,1.4fr)]" : "xl:grid-cols-[minmax(0,1fr)_380px]"}`}><section className="package-hotel-results min-w-0">{multiMode
      ? <MultiHotelBuilder destinationId={destId} destination={s.destino} stays={multiStays} onChange={next => { setMultiStays(next); setLink(""); setErr(""); }} rooms={rooms} adults={adults} childAges={kids} roomOccupancies={roomGuests} enabled={access.allowed && commissions.ready} />
      : <>{mobile && <MobileHotelTools source={accommodationSource} onSource={source => { setMinimumStars(0); if (source === "airbnb") openAirbnb(); else if (source === "ratehawk") openRateHawk(); else { setAccommodationSource("hotel"); setHotelPage(1); setQ(""); } }} count={list.length} query={q} onQuery={value => { setQ(value); setHotelPage(1); }} sort={sort} onSort={() => { setSort(sort === "asc" ? "desc" : "asc"); setHotelPage(1); }} stars={minimumStars} onStars={value => { setMinimumStars(value); setHotelPage(1); }} />}<div className="package-hotel-desktop-tools mb-4 space-y-3"><h1 className="text-2xl font-semibold">{accommodationSource === "hotel" ? "Hotéis encontrados" : accommodationSource === "airbnb" ? "Airbnb" : accommodationSource === "ratehawk" ? "RateHawk" : "Hospedagens salvas"} {displayedAccommodations.length > 0 && <span className="text-base font-normal text-muted-foreground">({displayedAccommodations.length})</span>}</h1><div className="flex flex-wrap gap-2"><button className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm text-muted-foreground"><Filter className="h-4 w-4" />Filtros</button><button type="button" onClick={() => setHotelMapOpen(true)} disabled={!list.length} className="flex items-center gap-2 rounded-xl border border-primary/30 bg-card px-4 py-2 text-sm font-semibold text-primary disabled:opacity-50"><MapPin className="h-4 w-4" />Ver no mapa</button><button onClick={() => { setSort(sort === "asc" ? "desc" : "asc"); setHotelPage(1); }} className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-sm text-muted-foreground">{sort === "asc" ? "Mais barato" : "Mais caro"}<ChevronDown className="h-4 w-4" /></button><div role="group" aria-label="Escolher fornecedor de hospedagem" className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1"><button type="button" aria-pressed={accommodationSource === "hotel"} onClick={() => { setAccommodationSource("hotel"); setHotelPage(1); setQ(""); }} className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${accommodationSource === "hotel" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>Hotéis</button><button type="button" aria-pressed={accommodationSource === "airbnb"} onClick={openAirbnb} className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${accommodationSource === "airbnb" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>Airbnb</button><button type="button" aria-pressed={accommodationSource === "ratehawk"} onClick={openRateHawk} className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${accommodationSource === "ratehawk" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"}`}>RateHawk</button></div></div></div>{editingCode && <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-muted-foreground"><span>O hotel selecionado foi recuperado da proposta. Outras ofertas precisam de uma nova pesquisa.</span><Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => void buscar()}>Buscar hotéis atuais</Button></div>}{accommodationSource === "ratehawk" ? <RateHawkResults destination={s.destino} result={rateHawkResult} loading={rateHawkLoading} onSearch={fetchRateHawk} onSelect={addRateHawkQuote} selected={sel} renderPreview={quote => <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold">Ver como aparece para o cliente</summary>
        <div className="mt-2 max-h-[70vh] overflow-auto rounded-lg border">
          <ProposalView demo p={{
            s: { destino: "Los Angeles · demonstração", checkin: s.checkin, checkout: s.checkout, hospedes: hosp, adults, childAges: kids, rooms, rav: 0 },
            hotels: [{ name: quote.name, address: quote.address, stars: 0, room: quote.room, image: quote.photos[0] ?? "", images: quote.photos, provider: "ratehawk", nightly: 1999 / Math.max(1, nights), total: 1999 }],
          }} />
        </div>
      </details>} /> : <><div className="mb-4 flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4"><SearchIcon className="h-4 w-4 text-muted-foreground" /><input placeholder={accommodationSource === "airbnb" ? "Buscar nos Airbnb..." : accommodationSource === "booking" ? "Buscar no Booking.com..." : "Buscar nos hotéis..."} className="w-full bg-transparent text-sm outline-none" value={q} onChange={e => { setQ(e.target.value); setHotelPage(1); }} /></div>{accommodationSource === "airbnb" && airbnbLoading && <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Buscando imóveis pela GeckoAPI...</div>}{accommodationSource === "airbnb" && airbnbError && <div role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><strong>Busca Airbnb indisponível.</strong><p className="mt-1">{airbnbError}</p><p className="mt-2 text-xs">A API usa o segredo GECKO_API_TOKEN configurado no servidor. Nenhuma seleção de hotel foi perdida.</p><button type="button" onClick={() => void fetchAirbnbListings(1)} disabled={airbnbLoading} className="mt-2 rounded-lg border border-amber-400 px-3 py-1.5 font-semibold">Tentar novamente</button></div>}{accommodationSource === "airbnb" && !airbnbLoading && !airbnbError && airbnbListings.length === 0 && <div className="mb-4 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm text-muted-foreground">Nenhum imóvel Airbnb disponível nesta busca. Verifique destino e datas ou tente novamente.</div>}{accommodationSource === "booking" && bookingLoading && <div role="status" className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm"><Loader2 className="h-4 w-4 animate-spin" />Consultando hotéis Booking.com...</div>}
{accommodationSource === "booking" && bookingWarning && <div role="status" className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{bookingWarning}</div>}{accommodationSource === "booking" && bookingError && <div role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><strong>Busca Booking.com indisponível.</strong><p className="mt-1">{bookingError}</p><button type="button" className="mt-2 rounded-lg border px-3 py-1.5" onClick={() => void fetchBookingListings()}>Tentar novamente</button></div>}
{accommodationSource === "booking" && !bookingLoading && !bookingError && !bookingListings.length && <p className="mb-4 rounded-xl border bg-card p-4 text-sm text-muted-foreground">Nenhuma hospedagem retornada pelo Booking.com para o destino e período informados. <button type="button" className="ml-1 font-semibold text-primary underline" onClick={() => void fetchBookingListings()}>Pesquisar novamente</button></p>}
{accommodationSource === "booking" && !!bookingListings.length && <p className="mb-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">Tarifa da estadia retornada pelo Booking.com para as datas e hóspedes informados. Confira impostos e disponibilidade antes de enviar a proposta.</p>}
{accommodationSource === "hotel" && !loading && !hotels.length && !err && <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">Nenhum hotel disponível para esta busca.</div>}{mobile && !accommodationLoading && displayedAccommodations.length > 0 && !list.length && <p role="status" className="rounded-xl border border-border bg-card p-4 text-sm">Nenhuma hospedagem corresponde aos filtros. Altere o nome ou a categoria.</p>}<div className="space-y-3">{hotelResults.items.map(h => { const on = sel.includes(h.id); return mobile ? <MobilePackageHotelCard key={h.id} hotel={h} selected={on} nights={nights} guests={adults + kids.length} commission={packagePricing(h.total, { ...pricingSearch, extras: h.extras ?? [] }, commissions.data ?? emptyCommissions).commission} sourceLink={h.provider === "airbnb" ? sellerAirbnbUrl(h, { checkin: s.checkin, checkout: s.checkout, adults: adults + kids.length }) ?? undefined : h.provider === "booking" ? h.sourceUrl : undefined} quoteBusy={bookingQuoteBusy !== null} onSelect={() => toggle(h.id)} onDetails={() => setGallery(h)} onQuote={() => void retryBookingHotel(h)} /> : <article key={h.id} aria-label={h.name} className={`flex overflow-hidden rounded-lg border bg-card transition ${on ? "border-primary ring-2 ring-primary/30" : "border-border"}`}><button type="button" onClick={() => setGallery(h)} className="w-20 shrink-0 sm:w-28 [&_img]:h-full [&_img]:min-h-32 [&_img]:w-full [&>div]:h-full [&>div]:min-h-32 [&>div]:w-full" aria-label="Ver fotos"><HotelPhoto hotel={h} /></button><div className="flex min-w-0 flex-1 flex-col p-2.5"><div className="flex items-start justify-between gap-2"><button type="button" onClick={() => setGallery(h)} className="text-left font-semibold hover:underline">{h.name}</button><div className="flex items-center gap-2"><div className="flex">{Array.from({ length: h.stars }).map((_, i) => <Star key={i} className="h-3.5 w-3.5 fill-star text-star" />)}</div><button aria-label="Selecionar" onClick={() => toggle(h.id)} className={`grid h-6 w-6 place-items-center rounded-full border-2 ${on ? "border-primary" : "border-border"}`}>{on && <span className="h-3 w-3 rounded-full bg-primary" />}</button></div></div><div className="mt-1 flex items-center gap-1 truncate text-xs text-muted-foreground"><MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{h.address}</span></div>{h.room && <div className="mt-1 truncate text-xs text-muted-foreground">{h.room}</div>}<div className="mt-2 flex items-baseline gap-1"><span className="text-xl font-bold">{h.provider === "booking" && h.total <= 0 ? "Tarifa indisponível" : brl(h.nightly)}</span><span className="text-xs text-muted-foreground">{h.provider === "booking" ? h.total > 0 ? "/ noite" : "consulte o hotel" : "/ noite"}</span><CreditCard className="ml-2 h-4 w-4 text-muted-foreground" /></div><div className="text-[11px] text-muted-foreground">{h.provider === "booking" && h.total <= 0 ? <span className="text-amber-800">A API não retornou preço total de estadia. {h.quoteError}</span> :
      <>{needsRoomTotalConfirmation(h, rooms) ? `Valor retornado pela API · conferir ${rooms} quartos: ` : h.provider === "booking" ? "Total da hospedagem: " : h.totalEstimated ? "Total estimado, taxas a confirmar: " : rooms > 1 && (!h.provider || h.provider === "hotel") ? `Total de ${rooms} quartos: ` : "Total de "}{brl(h.total)}</>}</div><div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">{(h.provider !== "booking" || h.total > 0) && <span className="rounded-md bg-success px-2 py-1 text-xs text-success-foreground">Comissão: {brl(packagePricing(h.total, { ...pricingSearch, extras: h.extras ?? [] }, commissions.data ?? emptyCommissions).commission)}</span>}<div className="flex flex-wrap items-center gap-2">{h.provider === "booking" && h.total <= 0 && <Button size="sm" variant="outline" disabled={bookingQuoteBusy !== null} onClick={() => void retryBookingHotel(h)}>{bookingQuoteBusy === h.id ? "Consultando..." : "Consultar tarifa"}</Button>}{h.provider === "booking" && h.sourceUrl && <a href={h.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center justify-center rounded-lg border border-primary px-3 py-1.5 text-xs font-semibold text-primary">Abrir anúncio no Booking.com ↗</a>}{h.provider === "airbnb" && sellerAirbnbUrl(h, { checkin: s.checkin, checkout: s.checkout, adults: adults + kids.length }) && <a href={sellerAirbnbUrl(h, { checkin: s.checkin, checkout: s.checkout, adults: adults + kids.length })!} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center justify-center rounded-lg border border-primary px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5">Abrir anúncio no Airbnb ↗</a>}<Button size="sm" variant="secondary" disabled={h.provider === "booking" && h.total <= 0} onClick={() => toggle(h.id)}>{h.provider === "booking" && h.total <= 0 ? "Sem tarifa" : on ? "Remover" : "Adicionar"}</Button></div></div></div></article>; })}</div>{!loading && list.length > 0 && <nav aria-label="Paginação dos hotéis" className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-border pt-4"><div className="text-xs text-muted-foreground">{hotelResults.start}–{hotelResults.end} de {list.length} hotéis <span className="block mt-1">Página {hotelResults.page} de {list.length ? hotelResults.pages : 1}</span></div><div className="flex gap-2"><Button variant="outline" size="sm" disabled={hotelResults.page === 1} onClick={() => setHotelPage(hotelResults.page - 1)}>Anterior</Button><Button variant="outline" size="sm" disabled={hotelResults.page === hotelResults.pages} onClick={() => setHotelPage(hotelResults.page + 1)}>Próxima</Button></div></nav>}{accommodationSource === "booking" && !!bookingNextPage && <button type="button" onClick={() => void fetchBookingListings(bookingNextPage)} disabled={bookingLoading} className="mt-3 w-full rounded-xl border border-primary px-4 py-2 text-sm font-semibold text-primary disabled:opacity-50">{bookingLoading ? "Carregando..." : "Carregar mais hotéis Booking.com"}</button>}{accommodationSource === "airbnb" && !!airbnbNextPage && <button type="button" onClick={() => void fetchAirbnbListings(airbnbNextPage)} disabled={airbnbLoading} className="mt-3 w-full rounded-xl border border-primary px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/5 disabled:opacity-50">{airbnbLoading ? "Carregando..." : `Carregar mais Airbnb (${airbnbTotal} encontrados)`}</button>}</>}</>}</section>
      <div className="package-flight-column min-w-0 space-y-4">{transport.mode === "air" && <div className="package-flight-results">{mobile && <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">Escolha os voos</h2><Button variant="outline" disabled={outF.loading || backF.loading} onClick={() => startFlightSearch(true)}>Atualizar voos</Button></div>}<div><div className="mb-4 space-y-3"><h2 className="text-2xl font-semibold">Voos encontrados {(outF.list.length + backF.list.length) > 0 && <span className="text-base font-normal text-muted-foreground">({outF.list.length + backF.list.length})</span>}</h2>{editingCode && <Button type="button" size="sm" variant="outline" className="ml-2" disabled={outF.loading || backF.loading} onClick={() => startFlightSearch(true)}>Buscar voos atuais na API</Button>}<div className="flex flex-wrap gap-2"><Popover><PopoverTrigger asChild><Button variant="outline" className="h-10 rounded-xl bg-card px-4 text-muted-foreground"><Filter />Filtros{directOnly && <span className="text-primary">· 1</span>}</Button></PopoverTrigger><PopoverContent align="start" className="w-72 space-y-4"><label className="flex items-center gap-2 text-sm"><Checkbox checked={directOnly} onCheckedChange={value => setDirectOnly(value === true)} />Somente voos diretos</label><label className="block space-y-2 text-sm"><span>Aeroporto de destino</span><Input aria-label="Aeroporto de destino" placeholder="Ex.: Maceió ou MCZ" value={destIata} onChange={e => setDestIata(e.target.value)} /></label><Button variant="ghost" size="sm" onClick={() => { setDirectOnly(false); setDestIata(""); setFlightQuery(""); }}>Limpar filtros</Button></PopoverContent></Popover><Button variant="outline" className="h-10 rounded-xl bg-card px-4 text-muted-foreground" onClick={() => setFlightSort(previous => previous === "asc" ? "desc" : "asc")}>{flightSort === "asc" ? "Mais barato" : "Mais caro"}<ChevronDown /></Button></div></div><div className="mb-4 flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4"><SearchIcon className="h-4 w-4 shrink-0 text-muted-foreground" /><input aria-label="Buscar nos voos" placeholder="Aeroporto, cidade, companhia ou voo (ex.: G3 1682)" className="min-w-0 w-full bg-transparent text-sm outline-none" value={flightQuery} onChange={e => setFlightQuery(e.target.value)} /></div>{(flightQuery || directOnly) && !outF.loading && !backF.loading && <p role="status" className="mb-3 text-xs text-muted-foreground">{outboundResults.length + returnResults.length} de {outF.list.length + backF.list.length} voos</p>}<p className="mb-2 text-xs font-medium text-primary">Você pode selecionar quantos voos quiser. O primeiro selecionado de cada trecho define o valor de referência do pacote.</p><div ref={outboundRef} tabIndex={-1} aria-label="Escolher voo de ida" className="scroll-mt-6 outline-none focus-visible:ring-2 focus-visible:ring-ring">{flightImageField("out")}<FlightPicker title="Voos de ida" leg={{ ...outF, list: outboundResults }} emptyMessage={outF.list.length ? "Nenhum voo de ida corresponde aos filtros." : undefined} selectedIds={flightOptions.out.map(f => f.id)} onSelect={f => choose("out", f)} /></div></div><div ref={returnRef} tabIndex={-1} aria-label="Escolher voo de volta" className="scroll-mt-6 outline-none focus-visible:ring-2 focus-visible:ring-ring">{flightImageField("back")}<FlightPicker title="Voos de volta" leg={{ ...backF, list: returnResults }} emptyMessage={backF.list.length ? "Nenhum voo de volta corresponde aos filtros." : undefined} selectedIds={flightOptions.back.map(f => f.id)} onSelect={f => choose("back", f)} /></div></div>}
        {transport.mode === "bus" ? <div className="package-bus-section"><TransportPanel s={pricingSearch} value={effectiveTransport} onBusyChange={setUploading} onChange={value => setS(previous => ({ ...previous, transport: value }))} /></div>  : transport.mode === "none" && !multiMode ? <div className="package-hotel-map relative h-[380px] overflow-hidden rounded-2xl border border-border bg-secondary">{list.slice(0, 40).map(h => <button key={h.id} onClick={() => toggle(h.id)} style={{ left: `${h.x}%`, top: `${h.y}%` }} className={`absolute -translate-x-1/2 rounded-full border px-2 py-1 text-xs font-bold shadow ${sel.includes(h.id) ? "z-10 border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>{brl(Math.round(h.total)).replace(",00", "")}</button>)}{!hotels.length && <span className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">O mapa aparece depois da busca</span>}</div> : null}
        <div ref={summaryRef} tabIndex={-1} aria-label="Resumo da proposta" className="package-summary-section scroll-mt-6 rounded-2xl border border-border bg-card p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"><div className="mb-3 flex justify-between"><h2 className="font-semibold">Seu resumo</h2><span className="text-sm text-muted-foreground">{multiMode ? multiStays.filter(stay => Boolean(stay.hotel)).length : sel.length} hospedagens</span></div>
        <div className="mb-4 rounded-xl border border-primary/20 bg-primary/5 p-3">
          <button type="button" role="switch" aria-checked={(s.interestFreeInstallments ?? 6) > 0} onClick={() => { setLink(""); setS(previous => ({ ...previous, interestFreeInstallments: (previous.interestFreeInstallments ?? 6) > 0 ? 0 : 6 })); }} className="flex w-full items-center justify-between gap-3 text-left text-sm font-semibold"><span>Ativar parcelamento sem juros</span><span className={`relative h-6 w-11 shrink-0 rounded-full transition ${(s.interestFreeInstallments ?? 6) > 0 ? "bg-primary" : "bg-muted-foreground/40"}`}><span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${(s.interestFreeInstallments ?? 6) > 0 ? "translate-x-[22px]" : "translate-x-0.5"}`} style={{left: 0}} /></span></button>
          {(s.interestFreeInstallments ?? 6) > 0 && <div className="mt-3"><div className="flex items-center justify-between gap-3">
            <label htmlFor="interest-free-installments" className="text-sm font-semibold text-foreground">Parcelas sem juros</label>
            <strong className="rounded-full bg-primary px-3 py-1 text-sm text-primary-foreground">{s.interestFreeInstallments ?? 6}x</strong>
          </div>
          <input
            id="interest-free-installments"
            aria-label="Quantidade de parcelas sem juros"
            type="range"
            min={1}
            max={12}
            step={1}
            value={s.interestFreeInstallments ?? 6}
            onChange={e => { setLink(""); setS(previous => ({ ...previous, interestFreeInstallments: Number(e.target.value) })); }}
            className="mt-3 w-full accent-primary"
          />
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground"><span>1x</span><span>6x</span><span>12x</span></div>
          </div>}
        </div>{multiMode && <MultiHotelPriceSummary stays={multiStays} search={pricingSearch} rules={normalizePaymentRules(s.paymentRules ?? paymentRulesQuery.data ?? DEFAULT_PAYMENT_RULES)} commissions={commissions.data ?? emptyCommissions} />}{!multiMode && sel.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma hospedagem selecionada.</p>}<div className="summary-hotel-list grid min-w-0 gap-3">{!multiMode && sel.map(id => { const h = selectedOffers[id]; if (!h) return null; const hotelSearch = { ...pricingSearch, extras: h.extras ?? [] }; const price = packagePricing(h.total, hotelSearch, commissions.data ?? emptyCommissions); const paymentRules = normalizePaymentRules(s.paymentRules ?? paymentRulesQuery.data ?? DEFAULT_PAYMENT_RULES); const freeInstallments = Math.max(0, Math.min(12, s.interestFreeInstallments ?? 6)); const embeddedFee = rateForInterestFreeInstallments(paymentRules, freeInstallments); const customerTotal = customerPackageTotal(price.total, embeddedFee) ?? price.total; const installment = installmentQuoteFromCustomerTotal(customerTotal, freeInstallments, embeddedFee, embeddedFee, freeInstallments); return <div key={id} className="summary-hotel-card min-w-0 space-y-3 rounded-xl border border-border bg-card p-3"><div className="flex min-w-0 items-start gap-3"><button type="button" className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-secondary [&_img]:h-full [&_img]:w-full [&_img]:object-cover [&>div]:h-full [&>div]:w-full" aria-label={`Ver fotos de ${h.name}`} onClick={() => setGallery(h)}><HotelPhoto hotel={h} /></button><div className="min-w-0 flex-1"><div className="flex items-start justify-between gap-2"><span className="min-w-0 break-words text-sm font-semibold leading-snug">{h.provider === "airbnb" ? "Airbnb · " : h.provider === "booking" ? "Booking.com · " : h.provider === "ratehawk" ? "RateHawk · " : "Hotel · "}{h.name}</span><button type="button" aria-label="Remover" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-secondary" onClick={() => toggle(id)}><Trash2 className="h-4 w-4 text-muted-foreground" /></button></div><div className="mt-1 break-words text-xs text-muted-foreground">{h.address}</div><div className="mt-2 text-xs text-muted-foreground">{rooms} {rooms === 1 ? "quarto" : "quartos"} · {nights} {nights === 1 ? "noite" : "noites"}</div></div></div><label className="block min-w-0 space-y-1 text-xs font-medium text-muted-foreground"><span>{rooms > 1 && (!h.provider || h.provider === "hotel") ? `Total dos ${rooms} quartos (R$)` : "Custo da hospedagem (R$)"}</span><Input className="w-full min-w-0 text-sm font-semibold tabular-nums" aria-label={`Custo de ${h.name}`} type="number" min={0} step="0.01" value={h.total} onChange={e => { const total = Math.max(0, Number(e.target.value)); updateSelectedOffer(id, item => ({ ...item, total, nightly: total / nights, confirmedRoomCount: undefined, ...((item.provider === "booking" || item.provider === "trivago" || item.provider === "ratehawk") ? { priceConfirmed: false, totalEstimated: true } : {}) })); setLink(""); }} /></label>{rooms > 1 && (!h.provider || h.provider === "hotel") && <label className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs font-medium"><input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={!needsRoomTotalConfirmation(h, rooms)} disabled={!Number.isFinite(h.total) || h.total <= 0} onChange={e => { const checked = e.target.checked; updateSelectedOffer(id, item => ({ ...item, confirmedRoomCount: checked ? rooms : undefined, totalEstimated: !checked })); setLink(""); }} /><span className="min-w-0 break-words">Total dos {rooms} quartos conferido no fornecedor</span></label>}{(h.provider === "booking" || h.provider === "trivago" || h.provider === "ratehawk") && <label className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs font-medium"><input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={!!h.priceConfirmed} disabled={!Number.isFinite(h.total) || h.total <= 0} onChange={e => { const checked = e.target.checked; updateSelectedOffer(id, item => ({ ...item, priceConfirmed: checked, totalEstimated: !checked })); setLink(""); }} /><span className="min-w-0 break-words">Valor conferido no fornecedor</span></label>}{h.totalEstimated && !needsRoomTotalConfirmation(h, rooms) && h.provider !== "booking" && h.provider !== "trivago" && <p className="text-xs text-muted-foreground">Tarifa estimada · conferir disponibilidade e taxas.</p>}<div className="space-y-2 border-t border-border pt-3"><h3 className="text-xs font-semibold">Serviços adicionais</h3>{(h.extras ?? []).map((item, i) => <div key={i} className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,.75fr)_auto] items-center gap-1"><Input className="min-w-0 text-xs" aria-label={`Serviço adicional ${i + 1} de ${h.name}`} placeholder="Ex.: Almoço" value={item.name} onChange={e => { setLink(""); updateSelectedOffer(id, hotel => ({ ...hotel, extras: (hotel.extras ?? []).map((v, j) => j === i ? { ...v, name: e.target.value } : v) })); }} /><Input className="min-w-0 text-xs" aria-label={`Valor do serviço adicional ${i + 1} de ${h.name}`} type="number" min={0} step="0.01" value={item.cost} onChange={e => { setLink(""); updateSelectedOffer(id, hotel => ({ ...hotel, extras: (hotel.extras ?? []).map((v, j) => j === i ? { ...v, cost: Math.max(0, Number(e.target.value)) } : v) })); }} /><Button aria-label={`Remover serviço adicional ${i + 1} de ${h.name}`} variant="ghost" size="icon" onClick={() => { setLink(""); updateSelectedOffer(id, hotel => ({ ...hotel, extras: (hotel.extras ?? []).filter((_, j) => j !== i) })); }}><Trash2 className="h-4 w-4" /></Button></div>)}<div className="flex flex-wrap gap-2">{["Almoço", "Passeio"].map(n => <Button key={n} variant="outline" size="sm" onClick={() => { setLink(""); updateSelectedOffer(id, hotel => ({ ...hotel, extras: [...(hotel.extras ?? []), { name: n, cost: 0 }] })); }}>+ {n}</Button>)}<Button variant="outline" size="sm" onClick={() => { setLink(""); updateSelectedOffer(id, hotel => ({ ...hotel, extras: [...(hotel.extras ?? []), { name: "", cost: 0 }] })); }}>+ Adicionar serviço</Button></div></div><dl className="min-w-0 space-y-2 border-t border-border pt-3 text-xs tabular-nums"><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><dt className="text-muted-foreground">Custo total dos serviços</dt><dd className="font-semibold">{brl(price.cost)}</dd></div><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><dt className="text-muted-foreground">Comissão ({commissionLabel(commissionForSearch(pricingSearch, commissions.data ?? emptyCommissions))})</dt><dd className="font-semibold">{brl(price.commission)}</dd></div><div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg border border-primary/20 bg-primary/10 px-3 py-2 text-primary"><dt className="min-w-0 text-xs font-semibold">{freeInstallments === 0 ? "Valor no Pix à vista" : "Valor do pacote para o cliente"}</dt><dd className="text-base font-bold">{brl(customerTotal)}</dd></div>{installment && <div className="col-span-full mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2 text-primary"><dt>Até {freeInstallments}x sem juros</dt><dd className="font-semibold">{freeInstallments}x de {brl(installment.installment)}</dd></div>}</dl></div>; })}</div>
        {transport.mode === "air" && <><div className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-3 text-sm">
          <strong>Voos selecionados:</strong> {flightOptions.out.length} de ida · {flightOptions.back.length} de volta
          <p className="mt-1 text-xs text-muted-foreground">Todos serão exibidos na proposta do cliente. O primeiro de cada trecho é a referência de preço do pacote.</p>
        </div>
        <SelectedFlightsSummary
          outbound={pickF.out}
          inbound={pickF.back}
          outboundDate={s.checkin}
          inboundDate={s.checkout}
          onShowOptions={direction => {
            if (mobile) { startFlightSearch(); goStep("voos"); setAdvanceTo(direction); return; }
            const target = direction === "out" ? outboundRef.current : returnRef.current;
            target?.scrollIntoView({ behavior: "smooth", block: "start" });
            target?.focus({ preventScroll: true });
          }}
          onRemove={direction => {
            const current = flightOptions[direction];
            const nextOptions = { ...flightOptions, [direction]: current.slice(1) };
            const next = primaryFlightsFromOptions(nextOptions);
            setFlightOptions(nextOptions);
            setPickF(next);
            setLink("");
            setS(prev => {
              const t = prev.transport;
              if (!t) return prev;
              const cleared = { company: "", departure: "", arrival: "" };
              return { ...prev, selectedFlights: savedFlightSnapshot(next), selectedFlightOptions: savedFlightOptionsSnapshot(nextOptions), transport: {
                ...t,
                outbound: next.out ? flightToTransportLeg(next.out) : cleared,
                inbound: next.back ? flightToTransportLeg(next.back) : cleared,
                price: fullFlightPrice(next),
              } };
            });
          }}
        /></>}
        {mobile && (transport.mode === "bus" || (transport.mode === "air" && !pickF.out && !pickF.back && flightsReady)) && <TransportPanel s={pricingSearch} value={effectiveTransport} />}
        {transport.mode === "air" && <label className="mt-4 block text-xs text-muted-foreground">Custo total das passagens (R$)<Input aria-label="Custo das passagens" type="number" min={0} step="0.01" value={transport.price ?? 0} onChange={e => setS(previous => ({ ...previous, transport: { ...transport, price: Math.max(0, Number(e.target.value)) } }))} /></label>}
        {(blackCampaignOpen || blackFriday) && <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border border-yellow-500 bg-zinc-950 p-4 text-white"><input type="checkbox" className="h-5 w-5 accent-yellow-400" checked={blackFriday} onChange={e => { setS(previous => ({ ...previous, blackFriday: e.target.checked })); setLink(""); setClientNameError(""); }} /><span><strong className="block text-yellow-400">Black Friday · oferta especial</strong><span className="text-xs text-zinc-300">Tema preto e mensagem promocional, sem nome do cliente.</span></span></label>}
        {!blackFriday && <div className="mt-4">
          <label htmlFor="client-name" className="mb-1 flex items-center justify-between text-sm font-semibold text-foreground">
            <span>Nome do cliente</span>
            <span className="text-xs font-bold text-destructive">* obrigatório</span>
          </label>
          <input
            id="client-name"
            required
            disabled={editLoading}
            aria-invalid={!!clientNameError}
            aria-describedby={clientNameError ? "client-name-error" : undefined}
            placeholder="Digite o nome do cliente"
            value={s.cliente ?? ""}
            onChange={e => { setLink(""); setClientNameError(""); setS({ ...s, cliente: e.target.value }); }}
            className={`w-full rounded-xl border bg-card px-3 py-3 text-sm outline-none transition ${clientNameError ? "border-destructive ring-2 ring-destructive/25" : "border-border focus:border-primary focus:ring-2 focus:ring-primary/20"}`}
          />
          {clientNameError && (
            <div id="client-name-error" role="alert" className="mt-3 rounded-xl border-2 border-destructive bg-destructive/10 px-4 py-4 text-center text-lg font-extrabold text-destructive shadow-sm">
              ⚠️ {clientNameError}
            </div>
          )}
        </div>}<Button disabled={!access.allowed || !commissions.ready || !selectionCount || uploading || saving || editLoading} onClick={gerar} className="mt-4 h-11 w-full"><Link2 className="h-4 w-4" />{uploading ? "Enviando passagem…" : saving ? "Salvando…" : editingCode ? "Salvar alterações" : mobile ? "Gerar proposta" : "Gerar link"}</Button>{!access.loading && !access.allowed && <p className="mt-2 text-xs text-muted-foreground">Geração de propostas disponível após a liberação do seu acesso.</p>}{link && <div className="mt-3 rounded-lg bg-success px-3 py-3 text-sm font-semibold text-success-foreground"><Check className="mr-1.5 inline h-4 w-4" />Proposta copiada com sucesso. Encaminhar para o cliente.</div>}</div></div></div>}
    {hotelMapOpen && !multiMode && <HotelMapPicker hotels={list} selectedIds={sel} onToggle={toggle} onClose={() => setHotelMapOpen(false)} />}
        {flowActive && commissions.ready && !flowLoading && (step === "hoteis" || step === "voos") && <MobilePackageFooter label={step === "hoteis" ? transport.mode === "air" ? "Próximo: voos" : transport.mode === "bus" ? "Próximo: transporte" : "Próximo: resumo" : "Próximo: resumo"} detail={step === "hoteis" ? (multiMode ? `${multiStays.filter(stay => Boolean(stay.hotel)).length} de ${multiStays.length} hospedagens` : `${sel.length} ${sel.length === 1 ? "hotel selecionado" : "hotéis selecionados"}`) : transport.mode === "air" ? `${Number(outboundReady) + Number(inboundReady)}/2 voos selecionados` : "Confira os dados do transporte"} disabled={flowLoading || !selectionCount || uploading || (step === "voos" && transport.mode === "air" && !flightsReady)} onNext={nextStep} />}
  </main>{gallery && <HotelGallery hotel={gallery} stay={{ checkin: s.checkin, checkout: s.checkout, adults: adults + kids.length }} onClose={() => setGallery(null)} />}</div>;
}
