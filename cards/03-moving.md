# Moving queue rule

In the moving branch the tally is still accurate for 14:05, but the original request may finish after that cut. No lock or guarantee against a duplicate exists. Keep every unresolved line on hold. Even proof that S08 was absent at the cutoff cannot make a blind resend safe at 14:06.

To see why, start with either valid reconstruction and let a delayed write for S08 arrive at 14:05:01. The 14:05 reports still agree. Without a fresh, settled view or an appropriate supplier-side guarantee, the next write could create a duplicate. Do not promote a historical absence into present permission.
