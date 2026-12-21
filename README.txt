UTA OIT — Chat Interactive Staffing Calculator (Historical 2022–2026 and 2027)

OPEN: staffing_calculator_merged.html (keep all .js files together).

1. Select Chat in the Channel dropdown.
2. Select historical or 2027 dates in Plan by date, or use the other tabs.
3. Adjust AHT, ASA target, abandonment target, patience, or unavailability in the shared assumption controls. This switches to CUSTOM what-if mode and recalculates the Chat results in all six tabs.
4. Use the additional Chat scenario controls for student-hours/week (headcount planning assumption), demand multiplier and baseline staffing multiplier.
5. 'Restore reference assumptions' returns the original historical semester-specific settings and 2027 15-minute AHT model.
6. Phone channel and its original calculations/HTML have not been changed.

DATA:
- 2027 hourly, daily, weekly and semester records from the finalized fixed-15-minute-AHT workbook.
- Historical observed daily ASA and original scenario results from the previous Colab exports.
- 6,432 historical hourly demand/staffing records from Chat_Historical_And_2027_What_If.xlsx (historical inputs derived from the original ServiceNow, PureCloud, and workforce workbooks).

MODEL:
- Erlang A (M/M/c+M), integer-server birth/death stationary distribution with fractional staffing as an answer-weighted interpolation of adjacent integer capacities.
- Default 2027 values display the saved finalized results; scenario changes recalculate hourly baseline/optimized ASA, abandonment and extra staffing.
- Historical default preserves observed historical AHT, semester effectiveness and patience; custom settings override all three.
- Historical actual ASA and raw hourly arrivals do not change when assumptions change, except arrivals are multiplied if the user explicitly changes the demand multiplier (observed actual ASA stays fixed).
- The historical +25% student scenario uses the available day-level student staffing share; this is an approximation of hourly student mix.
- Additional 2027 headcount uses a configurable hours-per-student/week planning assumption, not measured historical hours.
- For unavailable dates, no Phone data are substituted.

VALIDATION:
- The JavaScript engine was checked against saved 2027 default semester student-hours and headcounts (Spring 427 hours / 10 students; Fall 663.75 hours / 18 students).
- Custom scenarios use the same Erlang A equations as the validated Python code, but full browser interaction testing has not been completed in this environment.
- Phone source in the HTML is identical to the prior merged calculator; only external Chat scripts were added.

UPDATE: 2027 added to first historical/forecast ASA table. Historical +25% table replaced with daily 2027 +25% TOTAL baseline scheduled staffing. Global Chat controls update both tables. Phone code not modified.

REFERENCE-ALIGNED UPDATE (2026-11-16)
- Default 2027 baseline/optimized hourly values are read directly from Colab-exported reference data, not replaced by JavaScript estimates.
- Reference capacity: AHT=15 min, effectiveness=70%, patience=60 min, arrivals and staffing multipliers=1.
- Reference optimization additionally requires ASA target=30 sec, abandonment target=5%, step=0.25.
- Changing only a service target preserves baseline ASA and recomputes optimized staffing.
- Returning controls to the reference values automatically restores saved results.
- Historical reference mode uses recorded daily AHT and semester-specific effectiveness/patience.
- 2027 +25% staffing is a NEW modeled scenario; it is not a Colab reference output.
- Phone HTML/logic has not been changed.
