# Observational programme
## Primary question
Is the quasar fraction conditional on black-hole mass, redshift, fuel and environment explained by conventional accretion? Define f_Q(M,z,Lmin)=n_Q(M,z,Lmin)/n_BH(M,z), using comoving number densities in the same mass/redshift bins and selection model. Count quasars within the BH population, not alongside it. Stellar-mass black holes are excluded. Compare constant fraction, evolving fraction, and standard fuel-dependent models. A global constant fraction is not expected from known cosmic evolution.

## Data pipeline
1. Freeze SDSS DR16Q and Wu & Shen mass estimates; record hashes, survey mask, targeting, completeness, virial mass errors, luminosity cuts and cosmology.
2. Obtain independent total SMBH mass-function estimates from galaxy demographics and scaling relations, with occupation fraction and scatter. Include obscured AGN and luminosity-dependent selection. Do not divide raw catalog counts.
3. Fit matched mass/redshift bins, forward-model detection and mass errors. Compare constant vs evolving fractions using held-out likelihood and uncertainty intervals. Report systematic sensitivity and covariance.
4. Cross-match host stellar mass, molecular gas, star formation, central stellar deficit, inflow/outflow velocity, morphology, environment and merger history. Match controls in mass, redshift and environment. Distinguish expelled, displaced, heated and consumed matter.
5. Test a preregistered transition hazard against standard models using mass functions, quasar luminosity functions, Soltan mass-energy accounting, transient rate limits and merger remnants. Include source-frame time dilation and survey exposure.
6. Only after a robust unexplained residual, develop physical transition equations; validate on independent surveys. Report null results and competing explanations.

## Candidate objects (leads, not evidence of a bounce)
Holmberg 15A: depleted stellar core, alternative scouring by binary BHs; mass estimates vary.
B2 0402+379: massive binary, potential stalled inspiral.
J0529-4351: high accretion; luminosity is not saturation.
Little Red Dots: compact early sources, uncertain stellar/BH decomposition.
Odd Radio Circles: large radio shells, possible shocks/AGN feedback.
Hanny's Voorwerp: light echo of earlier activity.
Ophiuchus cluster: large AGN cavity, standard jet energy source.
Rogue BHs: recoil or dynamical displacement; fuel exhaustion alone does not displace a BH.

## Data leads (not yet ingested or independently verified in this iteration)
- https://www.sdss4.org/dr16/algorithms/qso_catalog/
- https://arxiv.org/abs/2209.03987
- https://arxiv.org/abs/2001.02696
- https://arxiv.org/abs/1511.08502 (accretion limit, not fundamental capacity)
- https://arxiv.org/abs/1401.6562 (Planck stars, speculative)
- https://zenodo.org/records/10403370

## Plain language
Count comparable black holes and find how many are shining as quasars at each cosmic age. Examine the gas and stars around them. Ask whether known mechanisms explain the patterns. Only if they do not, test new physics.
