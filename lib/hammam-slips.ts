export type HammamDeptKey = "HAMMAM" | "BEAUTY";
export type HammamDeptOrder = "HAMMAM_FIRST" | "BEAUTY_FIRST";

export interface HammamDeptSlipGroup {
  dept: HammamDeptKey;
  titleAr: string;
  subtitleAr: string;
  services: any[];
  stepNumber: number;
  totalSteps: number;
}

const HAMMAM_CATEGORIES = new Set(["LADIES_SPA", "BODY_MASKS", "MASSAGE", "WAX_SWEET"]);
const HAMMAM_KEYWORDS = /(حمام|مغربي|دلكة|دلكه|مساج|ساونا|بخار|جاكوزي|تكييس|ليفة|ليفه|طمي|سويت|شمع|واكس)/;

export function classifyHammamService(svc: any, catalog: any[] = []): HammamDeptKey {
  const matched =
    catalog.find((c) => c.id && svc?.id && c.id === svc.id) ||
    catalog.find((c) => c.nameAr && svc?.nameAr && c.nameAr.trim() === String(svc.nameAr).trim());

  const cat = String(svc?.category || matched?.category || "").toUpperCase();
  if (HAMMAM_CATEGORIES.has(cat)) {
    return "HAMMAM";
  }

  const name = String(svc?.nameAr || matched?.nameAr || "");
  if (HAMMAM_KEYWORDS.test(name)) {
    return "HAMMAM";
  }

  return "BEAUTY";
}

export function stripDeptOrderTag(notes?: string | null): string {
  return String(notes || "")
    .replace(/\[DEPT_ORDER:(HAMMAM_FIRST|BEAUTY_FIRST)\]/g, "")
    .trim();
}

export function extractHammamDeptOrder(
  notes: string | null | undefined,
  services: any[] = [],
  catalog: any[] = []
): HammamDeptOrder {
  const raw = String(notes || "");
  if (raw.includes("[DEPT_ORDER:BEAUTY_FIRST]")) return "BEAUTY_FIRST";
  if (raw.includes("[DEPT_ORDER:HAMMAM_FIRST]")) return "HAMMAM_FIRST";

  if (services.length > 0) {
    const firstDept = classifyHammamService(services[0], catalog);
    if (firstDept === "BEAUTY") return "BEAUTY_FIRST";
  }
  return "HAMMAM_FIRST";
}

export function getOrderedHammamDepartments(
  ticket: any,
  services: any[] = [],
  catalog: any[] = [],
  explicitOrder?: HammamDeptOrder
): HammamDeptSlipGroup[] {
  const hammamServices: any[] = [];
  const beautyServices: any[] = [];

  for (const svc of services) {
    if (classifyHammamService(svc, catalog) === "HAMMAM") {
      hammamServices.push(svc);
    } else {
      beautyServices.push(svc);
    }
  }

  const order = explicitOrder || extractHammamDeptOrder(ticket?.notes, services, catalog);
  const rawList: Array<Omit<HammamDeptSlipGroup, "stepNumber" | "totalSteps">> = [];

  const hammamEntry = {
    dept: "HAMMAM" as const,
    titleAr: "الحمام",
    subtitleAr: "أمر تشغيل خدمات الحمام والسبا (بدون أسعار)",
    services: hammamServices,
  };

  const beautyEntry = {
    dept: "BEAUTY" as const,
    titleAr: "مركز التجميل",
    subtitleAr: "أمر تشغيل خدمات مركز التجميل (بدون أسعار)",
    services: beautyServices,
  };

  if (order === "BEAUTY_FIRST") {
    if (beautyServices.length > 0) rawList.push(beautyEntry);
    if (hammamServices.length > 0) rawList.push(hammamEntry);
  } else {
    if (hammamServices.length > 0) rawList.push(hammamEntry);
    if (beautyServices.length > 0) rawList.push(beautyEntry);
  }

  const totalSteps = rawList.length;
  return rawList.map((entry, idx) => ({
    ...entry,
    stepNumber: idx + 1,
    totalSteps,
  }));
}

export function buildHammamDeptSlipHtml(params: {
  ticket: any;
  group: HammamDeptSlipGroup;
  branchName: string;
}): string {
  const { ticket, group, branchName } = params;
  const displaySpecialistName = ticket?.specialist?.name || ticket?.specialistName || "";
  const cleanNotes = stripDeptOrderTag(ticket?.notes);
  const stepBadge =
    group.totalSteps > 1
      ? group.stepNumber === 1
        ? `المرحلة (1 من ${group.totalSteps}) — يبدأ بهذا القسم أولاً`
        : `المرحلة (2 من ${group.totalSteps}) — بعد القسم الأول`
      : `أمر تشغيل مباشر — قسم ${group.titleAr}`;

  const rowsHtml = group.services
    .map(
      (svc: any, idx: number) => `
      <tr>
        <td style="padding: 6px 2px; text-align: center; font-family: monospace; font-weight: 900; width: 12%; border-bottom: 1px dashed #aaa;">${idx + 1}</td>
        <td style="padding: 6px 4px; text-align: right; font-weight: 900; font-size: 12px; width: 72%; border-bottom: 1px dashed #aaa;">${svc.nameAr}</td>
        <td style="padding: 6px 2px; text-align: center; width: 16%; border-bottom: 1px dashed #aaa;">
          <span style="display: inline-block; width: 14px; height: 14px; border: 1.5px solid #000; border-radius: 2px;"></span>
        </td>
      </tr>
    `
    )
    .join("");

  return `
    <div style="padding-top: 4px;">
      <div style="background: #000; color: #fff; text-align: center; padding: 7px 6px; border-radius: 4px; margin-bottom: 4px;">
        <div style="font-size: 19px; font-weight: 900; letter-spacing: 0.5px;">═══ ${group.titleAr} ═══</div>
        <div style="font-size: 9.5px; font-weight: 700; margin-top: 2px;">${group.subtitleAr}</div>
      </div>

      <div style="border: 2px solid #000; text-align: center; padding: 4px; font-weight: 900; font-size: 10.5px; margin-bottom: 5px; background: #f4f4f4;">
        ${stepBadge}
      </div>

      <div class="text-center bold" style="font-size: 9.5px; margin-bottom: 4px;">
        حمام الباشا VIP • ${branchName}
      </div>

      <div class="dashed-line"></div>

      <div style="font-size: 10.5px;">
        <div style="display: flex; justify-content: space-between;">
          <span class="bold">رقم الشيك:</span>
          <span class="black" style="font-family: monospace; font-size: 13px;">#${ticket?.ticketNumber || ""}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-top: 2px;">
          <span>الوقت:</span>
          <span style="font-family: monospace;">${new Date().toLocaleDateString("ar-EG")} • ${new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-top: 2px;">
          <span>العميلة:</span>
          <span class="black">${ticket?.customerName || "عميلة حمام الباشا VIP"}</span>
        </div>
        ${displaySpecialistName ? `
        <div style="display: flex; justify-content: space-between; margin-top: 2px;">
          <span>المتخصصة:</span>
          <span class="bold">${displaySpecialistName}${ticket?.chairNumber ? ` (محطة #${ticket.chairNumber})` : ""}</span>
        </div>
        ` : ""}
      </div>

      <div class="dashed-line"></div>

      <table>
        <thead>
          <tr>
            <th style="text-align: center; width: 12%;">#</th>
            <th style="text-align: right; width: 72%;">الخدمة المطلوب تنفيذها</th>
            <th style="text-align: center; width: 16%;">تم</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>

      ${cleanNotes ? `
      <div class="dashed-line"></div>
      <div style="font-size: 9.5px; font-weight: bold;">ملاحظة: ${cleanNotes}</div>
      ` : ""}

      <div class="dashed-line"></div>
      <div class="text-center" style="font-size: 9px; font-weight: bold;">
        بون تشغيل داخلي لقسم (${group.titleAr}) — مُسدد بالكاشير
      </div>
      <div class="cut-line">- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -</div>
    </div>
  `;
}
