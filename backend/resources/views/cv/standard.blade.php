<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{{ $cv->full_name }} — CV</title>
{{--
    The one CV layout every student shares. Rendered by dompdf, which has no
    flexbox or grid and cannot split a table row across pages — so the sidebar
    is absolutely placed on page one, the main column flows normally beside it,
    and the navy band is a `fixed` box dompdf repeats on every page.

    The portal's live preview (`site/src/features/cv/components/CvPreview.tsx`)
    draws the same layout in HTML. Change one, change the other.

    Every value is printed with {{ }}: student text is escaped, never markup.
--}}
<style>
    @page { margin: 12mm 0; }

    body {
        margin: 0;
        font-family: 'DejaVu Sans', sans-serif;
        font-size: 8.6pt;
        line-height: 1.45;
        color: #1e293b;
    }

    .band {
        position: fixed;
        top: -12mm;
        bottom: -12mm;
        left: 0;
        width: 68mm;
        background: #14224b;
    }

    .sidebar {
        position: absolute;
        top: 0;
        left: 0;
        width: 54mm;
        padding: 0 7mm;
        color: #ffffff;
    }

    .main {
        margin-left: 68mm;
        padding: 0 11mm 0 9mm;
    }

    .photo {
        width: 40mm;
        height: 40mm;
        border-radius: 3mm;
        border: 1mm solid #c79a3a;
        margin: 0 0 6mm 0;
    }

    .side-heading {
        font-size: 8.2pt;
        font-weight: bold;
        letter-spacing: 1.2pt;
        text-transform: uppercase;
        color: #c79a3a;
        border-bottom: 0.3mm solid #3b4a75;
        padding-bottom: 1.2mm;
        margin: 0 0 2.4mm 0;
    }

    .side-block { margin-bottom: 6mm; }
    .side-label { font-size: 7pt; color: #aab4d0; text-transform: uppercase; letter-spacing: 0.6pt; }
    .side-value { margin-bottom: 2.2mm; word-wrap: break-word; }
    .skill { margin-bottom: 1.4mm; }
    .skill-dot { color: #c79a3a; }
    .language { margin-bottom: 2mm; }
    .language-level { font-size: 7pt; color: #aab4d0; }
    .dots { color: #c79a3a; letter-spacing: 1pt; font-size: 8pt; }
    .dots-off { color: #3b4a75; }

    .name {
        font-size: 22pt;
        font-weight: bold;
        line-height: 1.1;
        color: #14224b;
        margin: 0;
    }

    .headline {
        font-size: 10.5pt;
        color: #c79a3a;
        font-weight: bold;
        margin: 1.5mm 0 0 0;
    }

    .header { margin-bottom: 6mm; }

    .section { margin-bottom: 5mm; }

    .section-heading {
        font-size: 9.4pt;
        font-weight: bold;
        letter-spacing: 1.2pt;
        text-transform: uppercase;
        color: #14224b;
        border-bottom: 0.5mm solid #c79a3a;
        padding-bottom: 1.2mm;
        margin: 0 0 2.6mm 0;
    }

    .summary-line { page-break-inside: avoid; }
    .summary-line p.summary-text { margin: 0 0 1.6mm 0; }

    .entry { margin-bottom: 3.4mm; page-break-inside: avoid; }
    .entry-row { width: 100%; border-collapse: collapse; }
    .entry-row td { padding: 0; vertical-align: top; }
    .entry-title { font-weight: bold; color: #0f172a; font-size: 9.2pt; }
    .entry-dates { text-align: right; white-space: nowrap; font-size: 7.8pt; color: #64748b; width: 34mm; }
    .entry-org { color: #475569; font-style: italic; }

    ul { margin: 1.2mm 0 0 0; padding: 0 0 0 4.2mm; }
    li { margin-bottom: 0.6mm; }

    .reference { margin-bottom: 3mm; page-break-inside: avoid; }
    .reference-name { font-weight: bold; color: #0f172a; }
    .reference-meta { color: #475569; }
</style>
</head>
<body>
<div class="band"></div>

<div class="sidebar">
    @if ($photo)
        <img class="photo" src="{{ $photo }}" alt="">
    @endif

    <div class="side-block">
        <p class="side-heading">Contact</p>
        @if ($cv->phone)
            <div class="side-label">Phone</div>
            <div class="side-value">{{ $cv->phone }}</div>
        @endif
        @if ($cv->email)
            <div class="side-label">Email</div>
            <div class="side-value">{{ $cv->email }}</div>
        @endif
        @if ($cv->address)
            <div class="side-label">Address</div>
            <div class="side-value">{{ $cv->address }}</div>
        @endif
    </div>

    @if ($dateOfBirth || $cv->nationality)
        <div class="side-block">
            <p class="side-heading">Personal</p>
            @if ($dateOfBirth)
                <div class="side-label">Date of birth</div>
                <div class="side-value">{{ $dateOfBirth }}</div>
            @endif
            @if ($cv->nationality)
                <div class="side-label">Nationality</div>
                <div class="side-value">{{ $cv->nationality }}</div>
            @endif
        </div>
    @endif

    @if ($skills)
        <div class="side-block">
            <p class="side-heading">{{ $skills['heading'] }}</p>
            @foreach ($skills['items'] as $skill)
                <div class="skill"><span class="skill-dot">&#9679;</span>&nbsp; {{ $skill['name'] }}</div>
            @endforeach
        </div>
    @endif

    @if ($languages)
        <div class="side-block">
            <p class="side-heading">{{ $languages['heading'] }}</p>
            @foreach ($languages['items'] as $language)
                <div class="language">
                    <div>{{ $language['name'] }}</div>
                    <div>
                        <span class="dots">{{ str_repeat('●', $language['level']->dots()) }}</span><span class="dots dots-off">{{ str_repeat('●', 4 - $language['level']->dots()) }}</span>
                        &nbsp;<span class="language-level">{{ $language['level']->label() }}</span>
                    </div>
                </div>
            @endforeach
        </div>
    @endif
</div>

<div class="main">
    <div class="header" data-block="header">
        <p class="name">{{ $cv->full_name }}</p>
        @if ($cv->headline)
            <p class="headline">{{ $cv->headline }}</p>
        @endif
    </div>

    @if ($summaryLines !== [])
        <div class="section summary">
            @foreach ($summaryLines as $line)
                <div class="summary-line" data-block="summary-{{ $loop->index }}">
                    @if ($loop->first)
                        <p class="section-heading">Profile</p>
                    @endif
                    <p class="summary-text">{{ $line }}</p>
                </div>
            @endforeach
        </div>
    @endif

    {{-- A heading is printed inside its first entry, which never splits across
         a page, so a heading can never be stranded at the foot of a page.
         `data-block` names each block kept whole, for `CvPdfService::layout()`:
         the builder's preview breaks its pages before the same keys. --}}
    @foreach ($main as $section)
        <div class="section">
            @if ($section['type'] === 'references')
                @foreach ($section['items'] as $reference)
                    <div class="reference" data-block="{{ $section['key'] }}-{{ $loop->index }}">
                        @if ($loop->first)
                            <p class="section-heading">{{ $section['heading'] }}</p>
                        @endif
                        <div class="reference-name">{{ $reference['name'] }}</div>
                        @if (($reference['position'] ?? null) || ($reference['organisation'] ?? null))
                            <div class="reference-meta">{{ implode(', ', array_filter([$reference['position'] ?? null, $reference['organisation'] ?? null])) }}</div>
                        @endif
                        @if (($reference['phone'] ?? null) || ($reference['email'] ?? null))
                            <div class="reference-meta">{{ implode('  |  ', array_filter([$reference['phone'] ?? null, $reference['email'] ?? null])) }}</div>
                        @endif
                    </div>
                @endforeach
            @else
                @foreach ($section['items'] as $entry)
                    <div class="entry" data-block="{{ $section['key'] }}-{{ $loop->index }}">
                        @if ($loop->first)
                            <p class="section-heading">{{ $section['heading'] }}</p>
                        @endif
                        <table class="entry-row">
                            <tr>
                                <td class="entry-title">{{ $entry['title'] }}</td>
                                @if ($entry['dates'])
                                    <td class="entry-dates">{{ $entry['dates'] }}</td>
                                @endif
                            </tr>
                        </table>
                        @if ($entry['organisation'] || $entry['location'])
                            <div class="entry-org">{{ implode(', ', array_filter([$entry['organisation'], $entry['location']])) }}</div>
                        @endif
                        @if ($entry['bullets'] !== [])
                            <ul>
                                @foreach ($entry['bullets'] as $bullet)
                                    <li>{{ $bullet }}</li>
                                @endforeach
                            </ul>
                        @endif
                    </div>
                @endforeach
            @endif
        </div>
    @endforeach
</div>
</body>
</html>
