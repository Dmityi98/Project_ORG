import React from 'react';

export function photoPath(photo) {
  return import.meta.env.BASE_URL + photo.path;
}

export function Source({ source }) {
  return <a href={source.url} target="_blank" rel="noreferrer">{source.label} <span aria-hidden="true">↗</span></a>;
}

export function PhotoCredit({ photo, cropped = false }) {
  return <>
    {photo.credit}
    {photo.url && <> <Source source={{ url: photo.url, label: photo.author ?? 'Карточка источника' }} /></>}
    {photo.license && <> · <Source source={photo.license} /> · {cropped || photo.cropped ? 'кадрировано' : 'уменьшено'}</>}
  </>;
}

export function QuestPhoto({ photo, className, eager = false, cropped = false }) {
  return (
    <figure className={className}>
      <img src={photoPath(photo)} alt={photo.alt} loading={eager ? 'eager' : 'lazy'} decoding="async" />
      <figcaption><PhotoCredit photo={photo} cropped={cropped} /></figcaption>
    </figure>
  );
}
