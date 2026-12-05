"""Toy population and mass-budget calculations; no observational inference."""
import argparse
import math
import random

def merger(m1, m2, loss):
    if min(m1,m2)<=0 or not 0<=loss<1:
        raise ValueError("positive masses; 0 <= loss < 1")
    return (m1+m2)*(1-loss)

def time_to_threshold(mass, threshold, supply, efficiency):
    if min(mass,threshold)<=0 or supply<0 or not 0<=efficiency<1:
        raise ValueError("invalid physical parameters")
    if mass>=threshold:
        return 0.0
    return (threshold-mass)/(supply*(1-efficiency)) if supply else math.inf

def sample(n, duty, seed):
    if n<=0 or not 0<=duty<=1:
        raise ValueError("invalid population")
    rng=random.Random(seed)
    active=sum(rng.random()<duty for _ in range(n))
    return active, active/n

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--n",type=int,default=100000)
    p.add_argument("--duty",type=float,default=.01)
    p.add_argument("--seed",type=int,default=42)
    a=p.parse_args()
    count,fraction=sample(a.n,a.duty,a.seed)
    print("SYNTHETIC ONLY",count,fraction)
    print("merger mass (solar masses)",merger(3e10,3e10,.05))
    print("years to arbitrary threshold",time_to_threshold(17e9,50e9,365.25,.1))

if __name__=="__main__":
    main()
