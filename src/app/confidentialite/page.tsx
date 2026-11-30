import type { Metadata } from "next";
import { Card, PageTitle } from "@/components/ui";

export const metadata: Metadata = {
  title: "Confidentialité — MaCuve",
  description: "Politique de confidentialité du site et de l'appli MaCuve.",
};

// Adresse de contact affichée (modifiable dans Vercel avec CONTACT_EMAIL).
const contactEmail = process.env.CONTACT_EMAIL || "service@montransfert.me";

// Page exigée par Google Play (l'appli utilise la position) : lien à donner dans la fiche de l'appli.
export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageTitle subtitle="Site et appli Android MaCuve · mise à jour le 30 novembre 2026">
        Politique de confidentialité
      </PageTitle>
      <Card className="space-y-5 text-sm leading-relaxed text-slate-700 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-slate-900">
        <p>
          MaCuve est une solution de MonTransfert (Montransfert, Résidence Les Parasoliers, Akanda, Gabon), responsable des
          données décrites ici.
        </p>

        <section className="space-y-2">
          <h2>Données que nous recueillons</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Clients : nom, numéro de téléphone, adresse de livraison (commune, quartier, repère) et commandes passées.</li>
            <li>
              Position du domicile : seulement si vous appuyez sur le bouton de localisation, pour placer votre domicile sur la
              carte et guider le livreur.
            </li>
            <li>
              Livreurs : nom, téléphone, informations sur la citerne et, pendant qu&apos;ils sont « disponibles » et que
              l&apos;appli est ouverte, leur position, pour proposer les commandes au camion le plus proche et permettre au
              client de suivre sa livraison.
            </li>
            <li>Paiements : référence et statut du paiement Airtel Money. Nous ne voyons jamais votre code PIN.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2>Pourquoi</h2>
          <p>
            Uniquement pour prendre, payer, livrer et suivre les commandes d&apos;eau, envoyer les codes de connexion et les
            avis de livraison par SMS, et payer les livreurs. Nous ne vendons pas vos données et n&apos;affichons pas de
            publicité.
          </p>
        </section>

        <section className="space-y-2">
          <h2>Avec qui elles sont partagées</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Le livreur de votre commande (nom, téléphone, adresse, position du domicile) et, pour le client, la position du camion pendant la livraison.</li>
            <li>MyPayGa et Airtel Money, pour le paiement.</li>
            <li>Nos hébergeurs techniques (Vercel pour le site, Neon pour la base de données) et notre prestataire d&apos;envoi de SMS.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2>Durée de conservation</h2>
          <p>
            Les commandes et paiements sont gardés aussi longtemps que l&apos;exigent nos obligations comptables. La position
            d&apos;un livreur est remplacée à chaque nouvel envoi : seule la dernière est gardée.
          </p>
        </section>

        <section className="space-y-2">
          <h2>Vos droits et la suppression de votre compte</h2>
          <p>
            Vous pouvez demander à consulter, corriger ou supprimer vos données et votre compte
            {contactEmail ? (
              <>
                {" "}
                en écrivant à <a className="text-sky-700 underline" href={`mailto:${contactEmail}`}>{contactEmail}</a>
              </>
            ) : (
              " auprès de MonTransfert"
            )}{" "}
            en indiquant votre numéro de téléphone. Nous répondons sous 30 jours. Les commandes déjà payées peuvent être
            gardées, sans votre nom, pour la comptabilité.
          </p>
        </section>

        <section className="space-y-2">
          <h2>Sécurité</h2>
          <p>Les échanges avec le site et l&apos;appli sont chiffrés (HTTPS). Les mots de passe et codes de connexion sont enregistrés sous forme chiffrée.</p>
        </section>
      </Card>
    </div>
  );
}
