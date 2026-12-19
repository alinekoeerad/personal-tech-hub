package portfolio

import (
	"regexp"
	"sort"
	"strconv"
	"strings"
)

var monthMap = map[string]int{
	"jan": 1, "january": 1,
	"feb": 2, "february": 2,
	"mar": 3, "march": 3,
	"apr": 4, "april": 4,
	"may": 5,
	"jun": 6, "june": 6,
	"jul": 7, "july": 7,
	"aug": 8, "august": 8,
	"sep": 9, "sept": 9, "september": 9,
	"oct": 10, "october": 10,
	"nov": 11, "november": 11,
	"dec": 12, "december": 12,
}

var dateTokenPattern = regexp.MustCompile(
	`(?i)\b(?:(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+((?:19|20)\d{2})|((?:19|20)\d{2})|(present|now|current))\b`,
)

// parseEntryDateRange extracts start and end YYYYMM values from an entry subtitle.
// Ongoing keywords ("Present", "Now", "Current") map to 999912 so active roles sort first.
func parseEntryDateRange(subtitle string) (endYM int, startYM int, ok bool) {
	matches := dateTokenPattern.FindAllStringSubmatch(subtitle, -1)
	if len(matches) == 0 {
		return 0, 0, false
	}

	tokens := make([]int, 0, len(matches))
	for _, m := range matches {
		switch {
		case m[4] != "":
			tokens = append(tokens, 999912)
		case m[1] != "" && m[2] != "":
			yr, _ := strconv.Atoi(m[2])
			mo := monthMap[strings.ToLower(m[1])]
			tokens = append(tokens, yr*100+mo)
		case m[3] != "":
			yr, _ := strconv.Atoi(m[3])
			tokens = append(tokens, yr*100)
		}
	}

	if len(tokens) == 0 {
		return 0, 0, false
	}
	if len(tokens) == 1 {
		return tokens[0], tokens[0], true
	}
	return tokens[len(tokens)-1], tokens[0], true
}

// sortEntries orders portfolio entries by entry_type, applying automatic reverse-chronological
// date sorting for experience and education, and sort_order for skill and achievement.
func sortEntries(entries []Entry) {
	sort.SliceStable(entries, func(i, j int) bool {
		a, b := entries[i], entries[j]
		if a.EntryType != b.EntryType {
			return a.EntryType < b.EntryType
		}

		endA, startA, okA := parseEntryDateRange(a.Subtitle)
		endB, startB, okB := parseEntryDateRange(b.Subtitle)

		if a.EntryType == "experience" || a.EntryType == "education" {
			if okA != okB {
				return okA
			}
			if okA && okB {
				if endA != endB {
					return endA > endB
				}
				if startA != startB {
					return startA > startB
				}
			}
			return a.SortOrder < b.SortOrder
		}

		if a.SortOrder != b.SortOrder {
			return a.SortOrder < b.SortOrder
		}
		if okA && okB {
			if endA != endB {
				return endA > endB
			}
			if startA != startB {
				return startA > startB
			}
		}
		return false
	})
}
