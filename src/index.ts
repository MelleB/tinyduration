interface DurationValues {
    years?: number
    months?: number
    weeks?: number
    days?: number
    hours?: number
    minutes?: number
    seconds?: number
}

export type Duration = {
    negative?: boolean
} & DurationValues

export type ParseConfig = {
    allowMultipleFractions?: boolean
}

const DEFAULT_PARSE_CONFIG: ParseConfig = {
    allowMultipleFractions: true,
}

const units: Array<{ unit: keyof DurationValues; symbol: string }> = [
    { unit: 'years', symbol: 'Y' },
    { unit: 'months', symbol: 'M' },
    { unit: 'weeks', symbol: 'W' },
    { unit: 'days', symbol: 'D' },
    { unit: 'hours', symbol: 'H' },
    { unit: 'minutes', symbol: 'M' },
    { unit: 'seconds', symbol: 'S' },
]

// Construction of the duration regex
const r = (name: string, unit: string): string => `((?<${name}>-?\\d*[\\.,]?\\d+)${unit})?`
const durationRegex = new RegExp(
    '^' +
        [
            '(?<negative>-)?P',
            r('years', 'Y'),
            r('months', 'M'),
            r('weeks', 'W'),
            r('days', 'D'),
            '(T',
            r('hours', 'H'),
            r('minutes', 'M'),
            r('seconds', 'S'),
            ')?', // end optional time
        ].join('') +
        '$',
)

function parseNum(s: string): number | undefined {
    if (s === '' || s === undefined || s === null) {
        return undefined
    }

    return parseFloat(s.replace(',', '.'))
}

export const InvalidDurationError = new Error('Invalid duration')
export const MultipleFractionsError = new Error('Multiple fractions specified')

export function parse(durationStr: string, config: ParseConfig = DEFAULT_PARSE_CONFIG): Duration {
    const match = durationRegex.exec(durationStr)
    if (!match || !match.groups) {
        throw InvalidDurationError
    }

    let empty = true
    let decimalFractionCount = 0
    const values: DurationValues = {}
    for (const { unit } of units) {
        if (match.groups[unit]) {
            empty = false
            values[unit] = parseNum(match.groups[unit])

            if (!config.allowMultipleFractions && !Number.isInteger(values[unit])) {
                decimalFractionCount++
                if (decimalFractionCount > 1) {
                    throw MultipleFractionsError
                }
            }
        }
    }

    if (empty) {
        throw InvalidDurationError
    }

    const duration: Duration = values
    if (match.groups.negative) {
        duration.negative = true
    }

    return duration
}

// Rewrites exponential notation (e.g. '1e-7', '1e+21') as plain decimal notation
const expandExponential = (numberAsString: string): string => {
    const [mantissa, exponent] = numberAsString.split('e')
    const negative = mantissa.startsWith('-')
    const unsignedMantissa = negative ? mantissa.slice(1) : mantissa
    const [integerPart, fractionPart = ''] = unsignedMantissa.split('.')
    const digits = integerPart + fractionPart
    const pointIndex = integerPart.length + parseInt(exponent, 10)

    let expanded: string
    if (pointIndex <= 0) {
        expanded = '0.' + '0'.repeat(-pointIndex) + digits
    } else if (pointIndex >= digits.length) {
        expanded = digits + '0'.repeat(pointIndex - digits.length)
    } else {
        expanded = digits.slice(0, pointIndex) + '.' + digits.slice(pointIndex)
    }

    return (negative ? '-' : '') + expanded
}

const s = (number: number | undefined, component: string): string | undefined => {
    if (!number) {
        return undefined
    }

    let numberAsString = number.toString()
    const exponentIndex = numberAsString.indexOf('e')
    if (exponentIndex > -1) {
        numberAsString = expandExponential(numberAsString)
    }

    return numberAsString + component
}

export function serialize(duration: Duration): string {
    if (
        !duration.years &&
        !duration.months &&
        !duration.weeks &&
        !duration.days &&
        !duration.hours &&
        !duration.minutes &&
        !duration.seconds
    ) {
        return 'PT0S'
    }

    return [
        duration.negative && '-',
        'P',
        s(duration.years, 'Y'),
        s(duration.months, 'M'),
        s(duration.weeks, 'W'),
        s(duration.days, 'D'),
        (duration.hours || duration.minutes || duration.seconds) && 'T',
        s(duration.hours, 'H'),
        s(duration.minutes, 'M'),
        s(duration.seconds, 'S'),
    ]
        .filter(Boolean)
        .join('')
}
