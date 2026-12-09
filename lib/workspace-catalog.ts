import type { Workspace } from "../types"

// Public location facts checked on 2026-12-08. These are directory entries,
// not a booking partnership, a live inventory feed or operator-confirmed rates.
const checked = "2026-12-08"
const photoRoot = "https://pub-0b6c7ff1caed4705bcb504cd96006f0a.r2.dev/website/city_center_images/hyderabad"
const unknown = ["latitude", "longitude", "pricePerDay", "pricePerHour", "pricePerMonth", "wifiSpeed", "noiseLevel", "washroomRating", "trafficScore", "metroDistance", "availableSeats", "parking", "cafeteria", "meetingRooms", "chargingPorts"]
type Entry = { id: string; name: string; operator: string; city: string; locality: string; source: string; image?: string; illustrative?: boolean; amenities?: string[]; types?: string[]; address?: string }

const isprout: Entry[] = [
  ["orbit", "Orbit", "Knowledge City", "orbit"],
  ["jayabheri", "Jayabheri Trendset Connect", "Kondapur", "jayabheri_trendset"],
  ["sohini", "Sohini Tech Park", "Financial District", "sohini_tech_park"],
  ["twitza", "My Home Twitza", "HITEC City", "my_home_twitza"],
  ["trinity", "Divyasree Trinity", "HITEC City", "divyasree_trinity"],
  ["modern", "Modern Profound", "Kondapur", "modern_profound"],
  ["golden-mile", "One Golden Mile", "Kokapet", "one_golden_mile"],
  ["purva", "Purva Summit", "HITEC City", "purva_summit"],
  ["minaas", "Minaas Center", "Gachibowli", "minaas"],
  ["sreshta", "Sreshta Marvel", "Kondapur", "sreshta_marvel"],
  ["sas", "SAS iTower", "Nanakramguda", "sas_i_tower"],
  ["pranava-one", "Pranava One", "Punjagutta", "pranava_one"],
].map(([id, name, locality, photo]) => ({
  id: `isprout-${id}`, name: `iSprout — ${name}`, operator: "iSprout", city: "Hyderabad", locality,
  source: "https://isprout.in/city/Hyderabad/", image: photo ? `${photoRoot}/${photo}/building.jpg` : undefined,
  types: ["Coworking", "Private office", "Managed office"],
}))

const cokarma: Entry[] = [
  { id: "cokarma-mahaveer", name: "CoKarma — Mahaveer Radiance", locality: "Jubilee Hills", source: "https://myhq.in/coworking-space/cokarma-mahaveer-radiance", image: "https://res.cloudinary.com/myhq/image/upload/q_auto/w_960/f_auto/workspaces/cokarma-mahaveer-radiance/ebwmdw.jpg" },
  { id: "cokarma-sark", name: "CoKarma — SARK", locality: "Kondapur", source: "https://myhq.in/dedicated/coworking-space/cokarma-kondapur", image: "https://res.cloudinary.com/myhq/image/upload/q_auto/w_960/f_auto/workspaces/cokarma-kondapur/exterior/vekgvy.jpg" },
  { id: "cokarma-durga", name: "CoKarma — Durga Towers", locality: "Begumpet", source: "https://myhq.in/dedicated/coworking-space/cokarma-durga-towers", image: "https://res.cloudinary.com/myhq/image/upload/q_auto/w_960/f_auto/workspaces/cokarma-durga-towers/dedicated/sau77s.jpg" },
  { id: "cokarma-kokapet", name: "CoKarma — Kokapet", locality: "Kokapet", source: "https://myhq.in/dedicated/coworking-space/cokarma-gachibowli", image: "https://res.cloudinary.com/myhq/image/upload/q_auto/w_960/f_auto/workspaces/cokarma-gachibowli/exterior/tpma8z.jpg" },
  { id: "cokarma-lake", name: "CoKarma — Lake View Tower", locality: "HITEC City", source: "https://myhq.in/coworking-space/cokarma-hiteccity", image: "https://res.cloudinary.com/myhq/image/upload/q_auto/w_960/f_auto/workspaces/cokarma-hiteccity/1.jpg" },
  { id: "cokarma-pranava", name: "CoKarma — Pranava", locality: "Kothaguda", source: "https://myhq.in/flexi/coworking-space/cokarma-hiteccity-2", image: "https://res.cloudinary.com/myhq/image/upload/q_auto/w_960/f_auto/workspaces/cokarma-hiteccity-2/flexi/plans/flexi-desk/f53zr2.jpg" },
  { id: "cokarma-district", name: "CoKarma — The District", locality: "Financial District", source: "https://myhq.in/flexi/coworking-space/cokarma-the-district", image: "https://res.cloudinary.com/myhq/image/upload/q_auto/w_960/f_auto/workspaces/cokarma-the-district/flexi/plans/flexi-desk/vsabp7.jpg" },
  { id: "cokarma-weave", name: "CoKarma — Myscape Weave", locality: "Financial District", source: "https://myhq.in/flexi/coworking-space/cokarma-myscape-weave", image: "https://res.cloudinary.com/myhq/image/upload/q_auto/w_960/f_auto/workspaces/cokarma-myscape-weave/flexi/plans/flexi-desk/x5g4ur.jpg" },
].map(entry => ({ ...entry, city: "Hyderabad", operator: "CoKarma", types: ["Coworking", "Private office", "Meeting room"], amenities: ["Meeting rooms"] }))

// Centre names published in Awfis' Hyderabad directory. Unpublished street details stay unknown.
const awfis: Entry[] = [
  ["dsl-abacus", "DSL Abacus IT Park", "Uppal"],
  ["dsl-abacus-2", "DSL Abacus IT Park 2", "Uppal"],
  ["hitech", "HiTech City", "HITEC City"],
  ["hitech-2", "HiTech City 2", "HITEC City"],
  ["hitech-3", "HiTech City 3", "HITEC City"],
  ["taj-deccan", "Taj Deccan", "Banjara Hills"],
  ["oyster", "Oyster Complex Begumpet", "Begumpet"],
  ["oyster-2", "Oyster Complex Begumpet 2", "Begumpet"],
  ["lorven", "Lorven Tiara Kondapur", "Kondapur"],
  ["myscape", "MyScape Weave", "Financial District"],
  ["prestige-phoenix", "Prestige Phoenix", "Hyderabad"],
  ["rajapushpa", "Rajapushpa Summit", "Hyderabad"],
  ["vasavi", "Vasavi MPM Ameerpet", "Ameerpet"],
  ["vasavi-2", "Vasavi MPM Ameerpet 2", "Ameerpet"],
  ["ohris", "Ohris Tech Park", "Hyderabad"],
  ["skytech", "Prestige Skytech", "Hyderabad"],
  ["laxmi", "Laxmi Cyber City", "Hyderabad"],
  ["jyothi", "Jyothi Granules", "Hyderabad"],
  ["jubilee", "800 Jubilee", "Jubilee Hills"],
  ["nsl", "NSL ICON", "Hyderabad"],
  ["aurobindo", "Aurobindo Orbit-2", "Hyderabad"],
  ["sarvotham", "Sarvotham", "Hyderabad"],
  ["nordwest", "Nordwest", "Hyderabad"],
  ["sita", "Sita Shelter", "Hyderabad"],
].map(([id, name, locality]) => ({
  id: `awfis-${id}`, name: `Awfis - ${name}`, operator: "Awfis", city: "Hyderabad", locality,
  source: id === "dsl-abacus" ? "https://www.awfis.com/office-space/hyderabad/uppal/coworking-abacus/office" : id === "dsl-abacus-2" ? "https://www.awfis.com/office-space/hyderabad/uppal/coworking-dsl-abacus-it-park-2/fixed" : "https://www.awfis.com/cities-locations",
  ...(id.startsWith("dsl-abacus") ? { address: `${id === "dsl-abacus-2" ? "4th floor" : "Ground floor"}, DSL Abacus IT Park, Survey Colony, IDA Uppal, Hyderabad, Telangana 500039`, image: "https://res.cloudinary.com/myhq/image/upload/q_auto/w_960/f_auto/workspaces/awfis-dsl-abacus-it-park/hmb94a.jpg" } : {}),
  types: ["Coworking", "Private office", "Meeting room"],
}))

const vizag: Entry[] = [
  { id: "isprout-lansum", name: "iSprout — Lansum Square", operator: "iSprout", city: "Visakhapatnam", locality: "Maddilapalem", source: "https://isprout.in/office/managed-office-space-in-visakhapatnam/", image: "https://pub-0b6c7ff1caed4705bcb504cd96006f0a.r2.dev/website/center_images/vizag/lansum_square/04.jpg", types: ["Coworking", "Private office", "Managed office", "Meeting room"], amenities: ["Internet access", "Parking", "Cafeteria", "Meeting rooms", "Front desk", "Daily cleaning"] },
  { id: "qubexpro-waltair", name: "Qubexpro Business Center", operator: "Qubexpro", city: "Visakhapatnam", locality: "Ram Nagar", address: "Level 5, Waltair Gate, Ram Nagar, Visakhapatnam, Andhra Pradesh 530003", source: "https://qubexpro.com/", image: "https://qubexpro.com/images/banner-02.jpg", types: ["Coworking", "Private office", "Meeting room"], amenities: ["Internet access", "Meeting rooms", "Tea and coffee", "Front desk", "24/7 access"] },
  { id: "iksana-wtc", name: "IKSANA — WTC AMTZ", operator: "IKSANA", city: "Visakhapatnam", locality: "AMTZ", address: "World Trade Centre AMTZ, Visakhapatnam, Andhra Pradesh", source: "https://www.iksana.work/city/visakhapatnam", image: "/workspace-photos/iksana-wtc.jpg", types: ["Coworking", "Private office", "Managed office", "Meeting room"], amenities: ["Internet access", "Meeting rooms", "Tea and coffee", "Front desk", "Power backup"] },
  { id: "works9to9-vizag", name: "Works9to9 — Dondaparthy Junction", operator: "Works9to9", city: "Visakhapatnam", locality: "Dondaparthy", source: "https://works9to9.com/coworking-space-in-visakhapatnam/", image: "/workspace-photos/works9to9-website.webp", illustrative: true, address: "43-29-53, Dondaparthy Junction, Visakhapatnam, Andhra Pradesh 530016", types: ["Coworking", "Private office", "Managed office", "Meeting room"], amenities: ["Internet access", "Meeting rooms", "Power backup", "Front desk", "Tea and coffee"] },
]

function toWorkspace(entry: Entry): Workspace {
  const amenities = entry.amenities || []
  const publishedFlags = { parking: amenities.includes("Parking"), cafeteria: amenities.includes("Cafeteria"), meetingRooms: amenities.includes("Meeting rooms") }
  return {
    id: `directory-${entry.id}`, name: entry.name, operator: entry.operator,
    address: entry.address || `${entry.locality}, ${entry.city}, India`, locality: entry.locality,
    description: `${entry.operator} office listing in ${entry.locality}, ${entry.city}. Explore the published location and ask the operator about current plans, facilities and availability.`,
    latitude: 0, longitude: 0, pricePerDay: 0, pricePerHour: null, hourlyRateUnit: null, pricePerMonth: 0,
    wifiSpeed: 0, parking: amenities.includes("Parking"), cafeteria: amenities.includes("Cafeteria"), meetingRooms: amenities.includes("Meeting rooms"), chargingPorts: false,
    noiseLevel: "Not provided", washroomRating: 0, trafficScore: 0, metroDistance: 0, availableSeats: 0, rating: 0,
    images: entry.id === "isprout-lansum" ? [entry.image!, "https://pub-0b6c7ff1caed4705bcb504cd96006f0a.r2.dev/website/center_images/vizag/lansum_square/05.jpg", "https://pub-0b6c7ff1caed4705bcb504cd96006f0a.r2.dev/website/center_images/vizag/lansum_square/06.jpg"] : entry.image ? [entry.image] : ["/workspace-photos/illustrative-workspace.jpg"], imageAttributions: entry.image ? [{ displayName: entry.source.includes("myhq.in") ? "myHQ listing" : entry.operator, uri: entry.source }] : [{ displayName: "Illustrative workspace photo - Unsplash", uri: "https://unsplash.com/" }],
    imageIsIllustrative: entry.illustrative || !entry.image,
    spaceType: "Coworking", supportedSpaceTypes: entry.types || ["Coworking"], publishedAmenities: amenities,
    sourceUrl: entry.source, sourceCheckedAt: checked, listingSource: "operator-directory",
    createdAt: `${checked}T00:00:00Z`, updatedAt: `${checked}T00:00:00Z`,
    unverifiedFields: unknown.filter(field => !(field in publishedFlags && publishedFlags[field as keyof typeof publishedFlags])),
  }
}

export const workspaceCatalog: Workspace[] = [...isprout, ...cokarma, ...awfis, ...vizag].map(toWorkspace)
export const directoryWorkspace = (id: string) => workspaceCatalog.find(w => w.id === id)

export function enrichDirectoryWorkspace(workspace: Workspace): Workspace {
  const published = directoryWorkspace(workspace.id)
  if (!published) return workspace
  const confirmed = (field: string) => {
    const value = workspace[field as keyof Workspace]
    return (typeof value === "number" && value > 0) || value === true || (field === "noiseLevel" && ["Low", "Medium", "High"].includes(String(value)))
  }
  return { ...published, ...workspace,
    operator: published.operator, sourceUrl: published.sourceUrl, sourceCheckedAt: published.sourceCheckedAt,
    listingSource: published.listingSource, supportedSpaceTypes: published.supportedSpaceTypes, publishedAmenities: published.publishedAmenities,
    imageAttributions: published.imageAttributions, imageIsIllustrative: published.imageIsIllustrative,
    unverifiedFields: published.unverifiedFields?.filter(field => !confirmed(field)),
  }
}

const identity = (name: string) => name.toLowerCase().replace(/coworking|co-working|managed|offices?|spaces?|business cent(?:er|re)/g, "").replace(/[^a-z0-9]/g, "")
export function mergeWorkspaceCatalog(stored: Workspace[]): Workspace[] {
  const result = stored.map(enrichDirectoryWorkspace)
  for (const entry of workspaceCatalog) {
    if (!result.some(w => w.id === entry.id || identity(w.name) === identity(entry.name))) result.push(entry)
  }
  return result.map(workspace => workspace.operator ? workspace : { ...workspace, operator: ["iSprout", "CoKarma", "Regus", "WeWork", "Awfis", "Smartworks", "Qubexpro", "IKSANA", "Works9to9"].find(name => workspace.name.toLowerCase().includes(name.toLowerCase())) })
}
