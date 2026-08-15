pragma circom 2.0.0;

include "node_modules/circomlib/circuits/comparators.circom";

template AgeCheck() {
    // Private input
    signal input birth_year;
    
    // Public inputs
    signal input current_year;
    signal input age_threshold;

    signal output out;

    // Use a 64-bit comparator (sufficient for year calculations)
    // GreaterEqThan checks if in[0] >= in[1]
    component gte = GreaterEqThan(64);

    // Calculate the user's age
    signal age;
    age <== current_year - birth_year;

    // Wire the inputs to the comparator
    gte.in[0] <== age;
    gte.in[1] <== age_threshold;

    // The output will be 1 if age >= age_threshold, otherwise 0
    out <== gte.out;

    // Enforce that the age requirement is met (1 == true)
    out === 1;
}

// Instantiate the component, defining which inputs are public.
// birth_year remains private by default since it is not in the public list.
component main {public [current_year, age_threshold]} = AgeCheck();
