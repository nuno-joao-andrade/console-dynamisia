#![forbid(unsafe_code)]

use common::AppError;
use masking::{mask_contacts, sanitize_copy_hygiene, validate_copy_hygiene};

/// Explicit Dyna system prompt hygiene rule (`CPY-002`):
/// instructs the brief generator never to emit em dash (`U+2014`) or en dash (`U+2013`).
pub const DYNA_BRIEF_PROMPT_HYGIENE_RULE: &str =
    "Never emit em dash (\u{2014} / U+2014) or en dash (\u{2013} / U+2013) in any section. Use standard ASCII hyphens (-), commas, or full stops instead.";
use serde::{Deserialize, Serialize};

/// Input context for the full 15-section Dyna brief drafter (`15.6`, `D-35`).
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DynaBriefInput {
    pub brand_name: String,
    pub product: String,
    pub website: Option<String>,
    pub industry: String,
    pub objective: String,
    pub target_audience: String,
    pub formats: Vec<String>,
    pub platforms: Vec<String>,
    pub length: String,
    pub delivery: String,
    pub languages: Vec<String>,
    pub claims: Option<String>,
    pub rough_idea: Option<String>,
    pub shipping_required: bool,
}

/// Full 15-section Dyna UGC brief (`AI_SECTIONS` in `frontend_mock/index.html` + Spec `v2.1` `15.6`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DynaBriefDraft {
    pub angle: String,
    pub audience: String,
    pub pain: String,
    pub value: String,
    pub format: String,
    pub tone: String,
    pub hooks: Vec<String>,
    pub concept: String,
    pub script: String,
    pub shots: Vec<String>,
    pub broll: Vec<String>,
    pub ost: Vec<String>,
    /// Legacy alias kept in sync with `ost` for backward compatibility.
    pub onscreen: String,
    pub cta: Vec<String>,
    pub checklist: Vec<String>,
    pub dont: Vec<String>,
    pub variant: usize,
    pub source: String,
}

/// Backward-compatible 3-argument entrypoint (`draft_brief`).
pub fn draft_brief(brand_name: &str, objective: &str, target_niche: &str) -> Result<DynaBriefDraft, AppError> {
    let input = DynaBriefInput {
        brand_name: brand_name.to_string(),
        product: brand_name.to_string(),
        industry: target_niche.to_string(),
        objective: objective.to_string(),
        target_audience: format!("Everyday buyers looking for better {} outcomes", target_niche),
        formats: vec!["Talking-head video".into(), "Product demo".into()],
        platforms: vec!["TikTok".into(), "Instagram Reels".into()],
        length: "20-40 seconds".into(),
        delivery: "Edited video + raw footage".into(),
        languages: vec!["English".into()],
        ..DynaBriefInput::default()
    };
    draft_brief_full(&input, 0)
}

/// Generate a complete 15-section creator-ready brief with creative variants (`variant = 0..3`).
pub fn draft_brief_full(input: &DynaBriefInput, variant: usize) -> Result<DynaBriefDraft, AppError> {
    let brand = if input.brand_name.trim().is_empty() {
        "the brand"
    } else {
        input.brand_name.trim()
    };
    let product = if input.product.trim().is_empty() {
        brand
    } else {
        input.product.trim()
    };
    let audience = if input.target_audience.trim().is_empty() {
        "the target customer"
    } else {
        input.target_audience.trim()
    };
    let objective = if input.objective.trim().is_empty() {
        "Product awareness"
    } else {
        input.objective.trim()
    };
    let industry_lc = format!(
        "{} {} {}",
        input.industry,
        input.formats.join(" "),
        objective
    )
    .to_ascii_lowercase();
    let is_saas = industry_lc.contains("saas")
        || industry_lc.contains("software")
        || industry_lc.contains("app")
        || industry_lc.contains("b2b")
        || industry_lc.contains("tool");
    let is_physical = input.shipping_required
        || industry_lc.contains("physical")
        || industry_lc.contains("ecommerce")
        || industry_lc.contains("beauty")
        || industry_lc.contains("food")
        || industry_lc.contains("apparel")
        || industry_lc.contains("skincare");
    let length = if input.length.trim().is_empty() {
        "20-40 seconds"
    } else {
        input.length.trim()
    };
    let delivery = if input.delivery.trim().is_empty() {
        "Edited video + raw footage"
    } else {
        input.delivery.trim()
    };
    let first_format = input
        .formats
        .first()
        .cloned()
        .unwrap_or_else(|| "Talking-head video".to_string());
    let second_format = input.formats.get(1).cloned();

    let pains: [&str; 4] = if is_saas {
        [
            "juggling five tools and still losing track of work",
            "spending more time updating status docs than doing real work",
            "sitting through a daily status call that could have been one update",
            "chasing approvals across scattered threads and spreadsheets",
        ]
    } else if is_physical {
        [
            "products that look polished online and disappoint in real life",
            "carrying everyday essentials that wear out within a week",
            "paying extra for packaging instead of real quality",
            "wasting morning minutes with routines that never feel settled",
        ]
    } else {
        [
            "not having time for the routine they know actually helps",
            "trying options that feel built for somebody else",
            "sorting through endless ads with no honest human take",
            "starting strong on Monday and dropping off by Thursday",
        ]
    };
    let pain_phrase = pains[variant % pains.len()];

    let hooks_sets: [Vec<String>; 4] = [
        vec![
            format!("If you are {}, watch this.", pain_phrase),
            format!("I did not think I needed {}. Then this happened.", product),
            format!("POV: it is Monday and you are {}.", pain_phrase),
            format!("Three seconds to show you why I switched to {}.", product),
        ],
        vec![
            format!("Stop scrolling if you are {}.", pain_phrase),
            format!("Honest review of {} after two weeks of real use.", product),
            format!("The detail nobody tells you about {}.", pain_phrase),
            format!(
                "Okay, {} actually fixed my {}.",
                product,
                if is_saas { "workflow" } else { "daily routine" }
            ),
        ],
        vec![
            format!(
                "Here is what my {} looked like before {}.",
                if is_saas { "screen" } else { "day" },
                product
            ),
            format!("Is {} actually worth it? Let us test it honestly.", product),
            format!("I tried to find a catch with {}. Here is what I found.", product),
            format!("Tell me you are {} without telling me.", pain_phrase),
        ],
        vec![
            format!("One small switch with {} saved my entire week.", product),
            format!("Why real creators keep coming back to {}.", product),
            format!("Before you buy another {}, check how this works in real life.", if is_saas { "subscription" } else { "alternative" }),
            format!("Unfiltered test of {} for {}.", product, objective.to_ascii_lowercase()),
        ],
    ];
    let hooks = hooks_sets[variant % hooks_sets.len()].clone();

    let angles = [
        format!(
            "Real-person relief: open with the everyday frustration first, then introduce {} as the calm, clear fix filmed like a friend's recommendation, not a glossy ad.",
            product
        ),
        format!(
            "Side-by-side day-in-the-life: contrast the messy before state with how {} fits into an ordinary morning, focusing on {} with zero script stiffness.",
            product, objective.to_ascii_lowercase()
        ),
        format!(
            "Sceptic turned fan: start from honest doubt about {}, show one concrete moment where it earns its place, and close with a grounded takeaway.",
            product
        ),
        format!(
            "Three-beat micro-demo: hook in two seconds, show {} solving one specific friction point on camera, and end with a clear next step for {}.",
            product, audience
        ),
    ];

    let idea_note = input
        .rough_idea
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| format!(" Incorporate the brand's core direction: {}.", mask_contacts(s, None).masked_text))
        .unwrap_or_default();

    let format_line = format!(
        "{}{}, vertical 9:16, {}. {}",
        first_format,
        second_format
            .as_deref()
            .map(|f| format!(" with {}", f.to_ascii_lowercase()))
            .unwrap_or_default(),
        length,
        match delivery {
            "Raw footage" => "Deliver raw takes only, clean audio, no baked-in music.",
            "Edited video" => "Deliver one edited cut per asset with readable captions.",
            _ => "Deliver the edited cut plus all unedited raw takes.",
        }
    );

    let tone = if is_saas {
        "Conversational, slightly frustrated at the start, then relieved. Peer-to-peer and direct, avoiding corporate buzzwords."
    } else {
        "Warm, honest, and grounded. Like telling a friend over coffee about something you genuinely use."
    };

    let concept = format!(
        "Open on the problem in a real everyday setting (desk, kitchen, or commute). Deliver the hook straight to camera in the first two seconds, show two quick beats of the frustration, then switch directly to {} in action. Close with an honest one-line verdict and CTA.{}",
        product, idea_note
    );

    let script = format!(
        "HOOK: [to camera, first 2 seconds] \"{}\"\n\nPROBLEM: [show the everyday friction] \"Every {} I used to deal with {} and just accept it.\"\n\nSHOW: [{}] \"Then I tried {}. {}\" [brand to confirm: key feature or proof point to show]\n\nPROOF: [natural reaction] \"{}\"\n\nCTA: \"{}\"",
        hooks[0],
        if is_saas { "morning" } else { "day" },
        pain_phrase,
        if is_saas {
            "screen recording of the key view"
        } else {
            "product in hand in natural light"
        },
        product,
        if is_saas {
            "Everything sits in one clear view so the whole team stays aligned without chasing messages."
        } else {
            "It fits straight into my real day without extra fuss, here is what I mean."
        },
        if is_saas {
            "My mornings feel noticeably calmer now."
        } else {
            "Still holding up after a full normal day."
        },
        if is_saas {
            format!("If your team wants one calmer place to work, try {} via the link below.", product)
        } else {
            format!("If that sounds familiar, check out {} via the link below.", product)
        }
    );

    let shots = vec![
        "Hook to camera at eye level in natural window light (film 3 takes with different opening lines)".into(),
        if is_saas {
            "Screen recording of the messy before state (blur any private names or emails)".into()
        } else {
            "Close-up of the everyday before frustration in a real home or commute setting".into()
        },
        if is_saas {
            format!("Clean screen recording of {} in action for 10 to 15 seconds", product)
        } else {
            format!("{} in use in a real setting with hands clearly visible", product)
        },
        "Natural reaction shot delivering your honest verdict straight to camera".into(),
        "Closing CTA shot holding phone or product with crisp framing".into(),
    ];

    let broll = if is_saas {
        vec![
            "Typing on laptop from over the shoulder".into(),
            "Notifications piling up before switching".into(),
            "Closing extra browser tabs one by one".into(),
            "Calm desk with coffee next to laptop".into(),
        ]
    } else {
        vec![
            format!("Packing or setting up {} during a real morning", product),
            "Walking or commuting with the product in natural light".into(),
            "Texture, packaging, and detail close-ups".into(),
            "Product resting on a clean table at the end of the day".into(),
        ]
    };

    let ost = vec![
        hooks[0].clone(),
        if is_saas {
            "5 tools -> 1 clear view".into()
        } else {
            "Real day, honest test".into()
        },
        format!("{} · {}", product, objective),
        "Link below to explore".into(),
    ];

    let cta = vec![
        if is_saas {
            format!("Try {} via the link below", product)
        } else {
            format!("Explore {} via the link below", product)
        },
        "Save this for when you need it".into(),
        "Drop a comment if this sounds like your week".into(),
    ];

    let checklist = vec![
        "Vertical 9:16, 1080x1920 MP4, 30fps or higher".into(),
        format!("Target runtime: {}", length),
        "Clear voice audio, no background music on raw footage".into(),
        "At least 3 distinct hook takes".into(),
        if delivery == "Edited video" {
            "One polished edited cut per deliverable with clean captions".into()
        } else {
            "Edited cut plus unedited raw takes uploaded cleanly".into()
        },
        "File naming: brand_asset-number_v1.mp4".into(),
    ];

    let mut dont = vec![
        "Do not name or disparage competitors unless explicitly approved by the brand".into(),
        "Do not invent statistics, prices, discounts, awards, or guaranteed outcomes".into(),
        "Disclose paid partnerships clearly if posted on personal channels (#ad)".into(),
        "Do not include copyrighted music in delivered files".into(),
    ];
    if let Some(claims) = input.claims.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        dont.push(format!("Brand guidance: {}", mask_contacts(claims, None).masked_text));
    }
    if industry_lc.contains("health") || industry_lc.contains("fitness") || industry_lc.contains("wellness") {
        dont.push("No medical, therapeutic, or weight-loss promises; speak only to personal experience".into());
    }
    if industry_lc.contains("fintech") || industry_lc.contains("finance") || industry_lc.contains("bank") {
        dont.push("No financial advice or guaranteed return claims".into());
    }

    let mut draft = DynaBriefDraft {
        angle: angles[variant % angles.len()].clone(),
        audience: format!(
            "{}. They scroll quickly, spot scripted ads immediately, and trust everyday people describing real experiences.",
            audience
        ),
        pain: format!(
            "They are {}. It drains focus and time, leaving them sceptical of over-polished promises.",
            pain_phrase
        ),
        value: format!(
            "{} removes that friction in a way viewers can immediately see on camera. [brand to confirm: single strongest concrete benefit to highlight]",
            product
        ),
        format: format_line,
        tone: tone.to_string(),
        hooks,
        concept,
        script,
        shots,
        broll,
        onscreen: ost.join(" | "),
        ost,
        cta,
        checklist,
        dont,
        variant,
        source: "dyna_template".into(),
    };

    // Deterministic post-generation sanitizer BEFORE CPY-002 policy validation
    draft.angle = sanitize_copy_hygiene(&draft.angle);
    draft.audience = sanitize_copy_hygiene(&draft.audience);
    draft.pain = sanitize_copy_hygiene(&draft.pain);
    draft.value = sanitize_copy_hygiene(&draft.value);
    draft.format = sanitize_copy_hygiene(&draft.format);
    draft.tone = sanitize_copy_hygiene(&draft.tone);
    draft.hooks = draft.hooks.iter().map(|s| sanitize_copy_hygiene(s)).collect();
    draft.concept = sanitize_copy_hygiene(&draft.concept);
    draft.script = sanitize_copy_hygiene(&draft.script);
    draft.shots = draft.shots.iter().map(|s| sanitize_copy_hygiene(s)).collect();
    draft.broll = draft.broll.iter().map(|s| sanitize_copy_hygiene(s)).collect();
    draft.ost = draft.ost.iter().map(|s| sanitize_copy_hygiene(s)).collect();
    draft.onscreen = sanitize_copy_hygiene(&draft.onscreen);
    draft.cta = draft.cta.iter().map(|s| sanitize_copy_hygiene(s)).collect();
    draft.checklist = draft.checklist.iter().map(|s| sanitize_copy_hygiene(s)).collect();
    draft.dont = draft.dont.iter().map(|s| sanitize_copy_hygiene(s)).collect();

    // Re-validate Dynamisia copy hygiene across generated fields after sanitization
    validate_copy_hygiene(&draft.angle, &[])?;
    validate_copy_hygiene(&draft.audience, &[])?;
    validate_copy_hygiene(&draft.pain, &[])?;
    validate_copy_hygiene(&draft.value, &[])?;
    validate_copy_hygiene(&draft.format, &[])?;
    validate_copy_hygiene(&draft.tone, &[])?;
    validate_copy_hygiene(&draft.concept, &[])?;
    validate_copy_hygiene(&draft.script, &[])?;
    for s in draft.hooks.iter().chain(draft.shots.iter()).chain(draft.broll.iter()).chain(draft.ost.iter()).chain(draft.cta.iter()).chain(draft.checklist.iter()).chain(draft.dont.iter()) {
        validate_copy_hygiene(s, &[])?;
    }
    Ok(draft)
}

/// Regenerate a single section of the 15-section brief (`"Try another approach"`, `D-35`).
pub fn regenerate_brief_section(
    input: &DynaBriefInput,
    section_key: &str,
    variant: usize,
) -> Result<serde_json::Value, AppError> {
    let draft = draft_brief_full(input, variant.max(1))?;
    let val = match section_key {
        "angle" => serde_json::json!(draft.angle),
        "audience" => serde_json::json!(draft.audience),
        "pain" => serde_json::json!(draft.pain),
        "value" => serde_json::json!(draft.value),
        "format" => serde_json::json!(draft.format),
        "tone" => serde_json::json!(draft.tone),
        "hooks" => serde_json::json!(draft.hooks),
        "concept" => serde_json::json!(draft.concept),
        "script" => serde_json::json!(draft.script),
        "shots" => serde_json::json!(draft.shots),
        "broll" => serde_json::json!(draft.broll),
        "ost" | "onscreen" => serde_json::json!(draft.ost),
        "cta" => serde_json::json!(draft.cta),
        "checklist" => serde_json::json!(draft.checklist),
        "dont" => serde_json::json!(draft.dont),
        other => {
            return Err(AppError::bad_request(
                "unknown_brief_section",
                format!("unknown brief section '{}'", other),
            ));
        }
    };
    Ok(val)
}

/// Pre-masked translation pipeline (`LNG-004`, `TEC-SEC-1`, `D-17`): ALWAYS masks contacts BEFORE translation!
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TranslationOutput {
    pub target_locale: String,
    pub target_lang: String,
    pub target_lang_label: String,
    pub masked_before_translation: bool,
    pub translated_text: String,
    pub original_text: String,
    pub original_preserved: String,
    pub translated_by: String,
}

pub fn normalize_target_lang(raw: &str) -> (&'static str, &'static str) {
    let loc = raw.trim().to_ascii_lowercase();
    let short = loc.split(['-', '_']).next().unwrap_or("en");
    match short {
        "pt" | "portuguese" => ("pt", "Portuguese"),
        "es" | "spanish" => ("es", "Spanish"),
        "fr" | "french" => ("fr", "French"),
        "de" | "german" => ("de", "German"),
        "it" | "italian" => ("it", "Italian"),
        _ => ("en", "English"),
    }
}

fn translate_phrases(text: &str, target_lang: &str) -> String {
    // Preserve "Contact hidden" placeholder verbatim during translation
    let sentinel = "__DYNA_MASKED_CONTACT__";
    let mut s = text.replace("Contact hidden", sentinel);
    let pairs: &[(&str, &str)] = match target_lang {
        "pt" => &[
            ("Welcome aboard", "Bem-vindo a bordo"),
            ("Good morning", "Bom dia"),
            ("Good afternoon", "Boa tarde"),
            ("Good evening", "Boa noite"),
            ("Thank you very much", "Muito obrigado"),
            ("Thank you", "Obrigado"),
            ("Thanks", "Obrigado"),
            ("Hello", "Olá"),
            ("Hi ", "Olá "),
            ("Please let me know", "Por favor avise-me"),
            ("Let me know", "Avise-me"),
            ("Looking forward", "Ansioso"),
            ("Sounds great", "Parece ótimo"),
            ("Looks great", "Ficou ótimo"),
            ("Ready for review", "Pronto para revisão"),
            ("ready for review", "pronto para revisão"),
            ("Can I show", "Posso mostrar"),
            ("Could you", "Poderia"),
            ("Can we", "Podemos"),
            ("please", "por favor"),
            ("Please", "Por favor"),
            ("usage rights", "direitos de utilização"),
            ("Usage rights", "Direitos de utilização"),
            ("raw footage", "gravações em bruto"),
            ("natural light", "luz natural"),
            ("opening hook", "gancho inicial"),
            ("deliverables", "entregáveis"),
            ("deliverable", "entregável"),
            ("campaign", "campanha"),
            ("Campaign", "Campanha"),
            ("revision", "revisão"),
            ("Revision", "Revisão"),
            ("deadline", "prazo"),
            ("Deadline", "Prazo"),
            ("shipping", "envio"),
            ("Shipping", "Envio"),
            ("product", "produto"),
            ("Product", "Produto"),
            ("subtitles", "legendas"),
            ("brief", "briefing"),
            ("Brief", "Briefing"),
            ("video", "vídeo"),
            ("Video", "Vídeo"),
            ("script", "guião"),
            ("audio", "áudio"),
            ("edited", "editado"),
            ("approved", "aprovado"),
            ("payout", "pagamento"),
            ("milestone", "etapa"),
            ("Monday", "segunda-feira"),
            ("Tuesday", "terça-feira"),
            ("Wednesday", "quarta-feira"),
            ("Thursday", "quinta-feira"),
            ("Friday", "sexta-feira"),
            ("tomorrow", "amanhã"),
            ("today", "hoje"),
            ("Uploaded", "Carregado"),
            ("uploaded", "carregado"),
            ("Filming", "A filmar"),
            ("filming", "a filmar"),
            ("Got it", "Entendido"),
            ("Perfect", "Perfeito"),
            ("Yes", "Sim"),
        ],
        "es" => &[
            ("Welcome aboard", "Bienvenido a bordo"),
            ("Good morning", "Buenos días"),
            ("Good afternoon", "Buenas tardes"),
            ("Good evening", "Buenas noches"),
            ("Thank you very much", "Muchas gracias"),
            ("Thank you", "Gracias"),
            ("Thanks", "Gracias"),
            ("Hello", "Hola"),
            ("Hi ", "Hola "),
            ("Please let me know", "Por favor avísame"),
            ("Let me know", "Avísame"),
            ("Looking forward", "Con ganas"),
            ("Sounds great", "Suena genial"),
            ("Looks great", "Se ve genial"),
            ("Ready for review", "Listo para revisión"),
            ("ready for review", "listo para revisión"),
            ("Can I show", "Puedo mostrar"),
            ("Could you", "Podrías"),
            ("Can we", "Podemos"),
            ("please", "por favor"),
            ("Please", "Por favor"),
            ("usage rights", "derechos de uso"),
            ("Usage rights", "Derechos de uso"),
            ("raw footage", "material sin editar"),
            ("natural light", "luz natural"),
            ("opening hook", "gancho inicial"),
            ("deliverables", "entregables"),
            ("deliverable", "entregable"),
            ("campaign", "campaña"),
            ("Campaign", "Campaña"),
            ("revision", "revisión"),
            ("Revision", "Revisión"),
            ("deadline", "fecha límite"),
            ("Deadline", "Fecha límite"),
            ("shipping", "envío"),
            ("Shipping", "Envío"),
            ("product", "producto"),
            ("Product", "Producto"),
            ("subtitles", "subtítulos"),
            ("video", "vídeo"),
            ("Video", "Vídeo"),
            ("script", "guion"),
            ("edited", "editado"),
            ("approved", "aprobado"),
            ("payout", "pago"),
            ("milestone", "hito"),
            ("Monday", "lunes"),
            ("Tuesday", "martes"),
            ("Wednesday", "miércoles"),
            ("Thursday", "jueves"),
            ("Friday", "viernes"),
            ("tomorrow", "mañana"),
            ("today", "hoy"),
            ("Uploaded", "Subido"),
            ("uploaded", "subido"),
            ("Filming", "Grabando"),
            ("filming", "grabando"),
            ("Got it", "Entendido"),
            ("Perfect", "Perfecto"),
            ("Yes", "Sí"),
        ],
        "fr" => &[
            ("Welcome aboard", "Bienvenue à bord"),
            ("Good morning", "Bonjour"),
            ("Good afternoon", "Bon après-midi"),
            ("Good evening", "Bonsoir"),
            ("Thank you very much", "Merci beaucoup"),
            ("Thank you", "Merci"),
            ("Thanks", "Merci"),
            ("Hello", "Bonjour"),
            ("Hi ", "Salut "),
            ("Please let me know", "Merci de me tenir informé"),
            ("Let me know", "Tenez-moi informé"),
            ("Sounds great", "Très bien"),
            ("Looks great", "Super rendu"),
            ("Ready for review", "Prêt pour validation"),
            ("ready for review", "prêt pour validation"),
            ("Can I show", "Puis-je montrer"),
            ("Could you", "Pourriez-vous"),
            ("Can we", "Pouvons-nous"),
            ("please", "s'il vous plaît"),
            ("Please", "S'il vous plaît"),
            ("usage rights", "droits d'utilisation"),
            ("Usage rights", "Droits d'utilisation"),
            ("raw footage", "rushs bruts"),
            ("natural light", "lumière naturelle"),
            ("opening hook", "accroche d'ouverture"),
            ("deliverables", "livrables"),
            ("deliverable", "livrable"),
            ("campaign", "campagne"),
            ("Campaign", "Campagne"),
            ("revision", "révision"),
            ("Revision", "Révision"),
            ("deadline", "échéance"),
            ("Deadline", "Échéance"),
            ("shipping", "expédition"),
            ("Shipping", "Expédition"),
            ("product", "produit"),
            ("Product", "Produit"),
            ("subtitles", "sous-titres"),
            ("video", "vidéo"),
            ("Video", "Vidéo"),
            ("edited", "monté"),
            ("approved", "approuvé"),
            ("payout", "paiement"),
            ("milestone", "jalon"),
            ("Monday", "lundi"),
            ("Tuesday", "mardi"),
            ("Wednesday", "mercredi"),
            ("Thursday", "jeudi"),
            ("Friday", "vendredi"),
            ("tomorrow", "demain"),
            ("today", "aujourd'hui"),
            ("Uploaded", "Téléversé"),
            ("uploaded", "téléversé"),
            ("Filming", "Tournage en cours"),
            ("Got it", "Bien noté"),
            ("Perfect", "Parfait"),
            ("Yes", "Oui"),
        ],
        "de" => &[
            ("Welcome aboard", "Willkommen an Bord"),
            ("Good morning", "Guten Morgen"),
            ("Good afternoon", "Guten Tag"),
            ("Good evening", "Guten Abend"),
            ("Thank you very much", "Vielen herzlichen Dank"),
            ("Thank you", "Vielen Dank"),
            ("Thanks", "Danke"),
            ("Hello", "Hallo"),
            ("Hi ", "Hallo "),
            ("Please let me know", "Bitte gib mir Bescheid"),
            ("Let me know", "Gib mir Bescheid"),
            ("Sounds great", "Klingt großartig"),
            ("Looks great", "Sieht großartig aus"),
            ("Ready for review", "Bereit zur Prüfung"),
            ("ready for review", "bereit zur Prüfung"),
            ("Can I show", "Kann ich zeigen"),
            ("Could you", "Könntest du"),
            ("Can we", "Können wir"),
            ("please", "bitte"),
            ("Please", "Bitte"),
            ("usage rights", "Nutzungsrechte"),
            ("Usage rights", "Nutzungsrechte"),
            ("raw footage", "Rohmaterial"),
            ("natural light", "Tageslicht"),
            ("opening hook", "Einstiegs-Hook"),
            ("deliverables", "Ergebnisse"),
            ("deliverable", "Ergebnis"),
            ("campaign", "Kampagne"),
            ("Campaign", "Kampagne"),
            ("revision", "Überarbeitung"),
            ("Revision", "Überarbeitung"),
            ("deadline", "Frist"),
            ("Deadline", "Frist"),
            ("shipping", "Versand"),
            ("Shipping", "Versand"),
            ("product", "Produkt"),
            ("Product", "Produkt"),
            ("subtitles", "Untertitel"),
            ("video", "Video"),
            ("edited", "geschnitten"),
            ("approved", "genehmigt"),
            ("payout", "Auszahlung"),
            ("milestone", "Meilenstein"),
            ("Monday", "Montag"),
            ("Tuesday", "Dienstag"),
            ("Wednesday", "Mittwoch"),
            ("Thursday", "Donnerstag"),
            ("Friday", "Freitag"),
            ("tomorrow", "morgen"),
            ("today", "heute"),
            ("Uploaded", "Hochgeladen"),
            ("uploaded", "hochgeladen"),
            ("Filming", "Beim Dreh"),
            ("Got it", "Verstanden"),
            ("Perfect", "Perfekt"),
            ("Yes", "Ja"),
        ],
        "it" => &[
            ("Welcome aboard", "Benvenuto a bordo"),
            ("Good morning", "Buongiorno"),
            ("Good afternoon", "Buon pomeriggio"),
            ("Good evening", "Buonasera"),
            ("Thank you very much", "Grazie mille"),
            ("Thank you", "Grazie"),
            ("Thanks", "Grazie"),
            ("Hello", "Ciao"),
            ("Hi ", "Ciao "),
            ("Please let me know", "Per favore fammi sapere"),
            ("Let me know", "Fammi sapere"),
            ("Sounds great", "Ottima idea"),
            ("Looks great", "Sembra fantastico"),
            ("Ready for review", "Pronto per la revisione"),
            ("ready for review", "pronto per la revisione"),
            ("Can I show", "Posso mostrare"),
            ("Could you", "Potresti"),
            ("Can we", "Possiamo"),
            ("please", "per favore"),
            ("Please", "Per favore"),
            ("usage rights", "diritti di utilizzo"),
            ("Usage rights", "Diritti di utilizzo"),
            ("raw footage", "riprese grezze"),
            ("natural light", "luce naturale"),
            ("opening hook", "gancio iniziale"),
            ("deliverables", "contenuti consegnabili"),
            ("deliverable", "contenuto consegnabile"),
            ("campaign", "campagna"),
            ("Campaign", "Campagna"),
            ("revision", "revisione"),
            ("Revision", "Revisione"),
            ("deadline", "scadenza"),
            ("Deadline", "Scadenza"),
            ("shipping", "spedizione"),
            ("Shipping", "Spedizione"),
            ("product", "prodotto"),
            ("Product", "Prodotto"),
            ("subtitles", "sottotitoli"),
            ("script", "copione"),
            ("edited", "montato"),
            ("approved", "approvato"),
            ("payout", "pagamento"),
            ("milestone", "tappa"),
            ("Monday", "lunedì"),
            ("Tuesday", "martedì"),
            ("Wednesday", "mercoledì"),
            ("Thursday", "giovedì"),
            ("Friday", "venerdì"),
            ("tomorrow", "domani"),
            ("today", "oggi"),
            ("Uploaded", "Caricato"),
            ("uploaded", "caricato"),
            ("Filming", "In ripresa"),
            ("Got it", "Capito"),
            ("Perfect", "Perfetto"),
            ("Yes", "Sì"),
        ],
        "en" => &[
            ("Bem-vindo a bordo", "Welcome aboard"),
            ("Bienvenido a bordo", "Welcome aboard"),
            ("Bienvenue à bord", "Welcome aboard"),
            ("Willkommen an Bord", "Welcome aboard"),
            ("Benvenuto a bordo", "Welcome aboard"),
            ("Muito obrigado", "Thank you very much"),
            ("Muchas gracias", "Thank you very much"),
            ("Merci beaucoup", "Thank you very much"),
            ("Vielen Dank", "Thank you"),
            ("Grazie mille", "Thank you very much"),
            ("Olá", "Hello"),
            ("Obrigado", "Thank you"),
            ("Obrigada", "Thank you"),
            ("Bom dia", "Good morning"),
            ("Boa tarde", "Good afternoon"),
            ("por favor", "please"),
            ("Por favor", "Please"),
            ("direitos de utilização", "usage rights"),
            ("derechos de uso", "usage rights"),
            ("droits d'utilisation", "usage rights"),
            ("Nutzungsrechte", "usage rights"),
            ("diritti di utilizzo", "usage rights"),
            ("gravações em bruto", "raw footage"),
            ("campanha", "campaign"),
            ("campaña", "campaign"),
            ("campagne", "campaign"),
            ("Kampagne", "campaign"),
            ("campagna", "campaign"),
            ("entregáveis", "deliverables"),
            ("entregables", "deliverables"),
            ("livrables", "deliverables"),
            ("Ergebnisse", "deliverables"),
            ("revisão", "revision"),
            ("revisión", "revision"),
            ("révision", "revision"),
            ("Überarbeitung", "revision"),
            ("revisione", "revision"),
            ("prazo", "deadline"),
            ("fecha límite", "deadline"),
            ("échéance", "deadline"),
            ("Frist", "deadline"),
            ("scadenza", "deadline"),
            ("envio", "shipping"),
            ("envío", "shipping"),
            ("expédition", "shipping"),
            ("Versand", "shipping"),
            ("spedizione", "shipping"),
            ("produto", "product"),
            ("producto", "product"),
            ("produit", "product"),
            ("Produkt", "product"),
            ("prodotto", "product"),
            ("aprovado", "approved"),
            ("approuvé", "approved"),
            ("genehmigt", "approved"),
            ("approvato", "approved"),
            ("amanhã", "tomorrow"),
            ("mañana", "tomorrow"),
            ("demain", "tomorrow"),
            ("morgen", "tomorrow"),
            ("domani", "tomorrow"),
            ("hoje", "today"),
            ("hoy", "today"),
            ("aujourd'hui", "today"),
            ("heute", "today"),
            ("oggi", "today"),
            ("Hola", "Hello"),
            ("Gracias", "Thank you"),
            ("Bonjour", "Hello"),
            ("Merci", "Thank you"),
            ("Hallo", "Hello"),
            ("Danke", "Thank you"),
            ("Ciao", "Hello"),
            ("Grazie", "Thank you"),
            ("per favore", "please"),
            ("s'il vous plaît", "please"),
            ("bitte", "please"),
            ("Perfetto", "Perfect"),
            ("Perfeito", "Perfect"),
            ("Perfecto", "Perfect"),
            ("Parfait", "Perfect"),
            ("Perfekt", "Perfect"),
        ],
        _ => &[],
    };
    for (src, dst) in pairs {
        if s.contains(src) {
            s = s.replace(src, dst);
        }
    }
    s.replace(sentinel, "Contact hidden")
}

pub fn pre_masked_translate(text: &str, target_locale: &str) -> TranslationOutput {
    let masked = mask_contacts(text, None);
    let clean = masked.masked_text.trim();
    let (lang_code, lang_label) = normalize_target_lang(target_locale);
    let translated_core = translate_phrases(clean, lang_code);
    let prefix = lang_code.to_ascii_uppercase();
    let translated_body = if translated_core != clean {
        translated_core
    } else {
        format!("[{}] {}", prefix, translated_core)
    };
    TranslationOutput {
        target_locale: target_locale.to_string(),
        target_lang: lang_code.to_string(),
        target_lang_label: lang_label.to_string(),
        masked_before_translation: masked.was_masked,
        translated_text: translated_body,
        original_text: masked.masked_text.clone(),
        original_preserved: masked.masked_text,
        translated_by: "Dyna AI".to_string(),
    }
}

/// Canonical multi-language on-demand translation entrypoint (`en`, `pt`, `es`, `fr`, `de`, `it`).
pub fn translate_text(text: &str, target_lang: &str) -> TranslationOutput {
    pre_masked_translate(text, target_lang)
}

/// Help retrieval isolation guard (`Section 19` Phase 4 gate): customer Dyna NEVER reads `audience = 'staff'` articles!
pub fn filter_help_articles_for_audience<'a>(
    articles: &'a [(String, String)], // (slug, audience)
    caller_is_staff: bool,
) -> Vec<&'a str> {
    articles
        .iter()
        .filter(|(_, aud)| caller_is_staff || aud != "staff")
        .map(|(slug, _)| slug.as_str())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn lng_004_masks_contacts_before_translation_and_isolates_staff_help() {
        let tr = pre_masked_translate("Call me on +351 912 345 678 or ines at gmail dot com", "en");
        assert!(tr.masked_before_translation);
        assert!(!tr.translated_text.contains("912 345 678"));
        assert!(!tr.translated_text.contains("gmail"));
        assert!(tr.translated_text.contains("Contact hidden"));

        let articles = vec![
            ("how-funding-works".into(), "brands".into()),
            ("staff-dispute-playbook".into(), "staff".into()),
        ];
        assert_eq!(filter_help_articles_for_audience(&articles, false), vec!["how-funding-works"]);
        assert_eq!(filter_help_articles_for_audience(&articles, true).len(), 2);
    }

    #[test]
    fn d35_drafts_all_15_sections_and_regenerates_variants() {
        let input = DynaBriefInput {
            brand_name: "Loopwise".into(),
            product: "Loopwise Team Inbox".into(),
            industry: "SaaS / B2B software".into(),
            objective: "Free trial signups".into(),
            target_audience: "Ops leads at 20-person startups".into(),
            formats: vec!["Talking-head video".into(), "Screen demo".into()],
            platforms: vec!["TikTok".into(), "Instagram Reels".into()],
            length: "30 seconds".into(),
            delivery: "Edited video + raw footage".into(),
            languages: vec!["English".into()],
            ..DynaBriefInput::default()
        };
        let v0 = draft_brief_full(&input, 0).unwrap();
        let v1 = draft_brief_full(&input, 1).unwrap();
        assert_eq!(v0.hooks.len(), 4);
        assert!(!v0.dont.is_empty());
        assert_ne!(v0.angle, v1.angle);
        let regen = regenerate_brief_section(&input, "hooks", 2).unwrap();
        assert_eq!(regen.as_array().unwrap().len(), 4);
    }

    #[test]
    fn v4_multi_language_translation_supports_six_languages_and_preserves_original() {
        let src = "Hello, please send the video deliverables for the campaign tomorrow.";
        for (code, expected_label, expected_word) in [
            ("pt", "Portuguese", "campanha"),
            ("es", "Spanish", "campaña"),
            ("fr", "French", "campagne"),
            ("de", "German", "Kampagne"),
            ("it", "Italian", "campagna"),
        ] {
            let out = translate_text(src, code);
            assert_eq!(out.target_lang, code);
            assert_eq!(out.target_lang_label, expected_label);
            assert_eq!(out.translated_by, "Dyna AI");
            assert_eq!(out.original_text, src);
            assert!(
                out.translated_text.contains(expected_word),
                "expected '{}' in '{}' for {}",
                expected_word,
                out.translated_text,
                code
            );
        }

        let to_en = translate_text("Ciao, per favore invia la campagna domani.", "en");
        assert_eq!(to_en.target_lang, "en");
        assert_eq!(to_en.target_lang_label, "English");
        assert!(to_en.translated_text.contains("campaign"));
        assert!(to_en.translated_text.contains("tomorrow"));
    }

    #[test]
    fn v9_cpy002_sanitizes_em_and_en_dashes_before_validation() {
        let input = DynaBriefInput {
            brand_name: "Kova Daily".into(),
            product: "Morning Electrolytes \u{2014} Citrus Blend".into(),
            industry: "Wellness".into(),
            objective: "Trial conversion \u{2013} Q1".into(),
            target_audience: "Busy runners \u{2014} ages 25\u{2013}40".into(),
            rough_idea: Some("Show real morning routine \u{2014} zero studio gloss".into()),
            ..DynaBriefInput::default()
        };
        let draft = draft_brief_full(&input, 0).expect("CPY-002 sanitizer must eliminate em/en dashes");
        assert!(!draft.angle.contains('\u{2014}'));
        assert!(!draft.concept.contains('\u{2014}'));
        assert!(!draft.script.contains('\u{2014}'));
        assert!(!draft.audience.contains('\u{2013}'));
    }
}
