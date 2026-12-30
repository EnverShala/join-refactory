-- 0011: Kontonamen nach der Kürzung in 0010 nachziehen (14-WR-02). Der Runner führt die Datei in einer
-- Transaktion aus. Eigene Migration statt Änderung an 0010: Deren Prüfsumme ist in bereits migrierten
-- Datenbanken gespeichert, eine Änderung würde dort als Drift abbrechen.

-- Die Kontogrenze (60) zählt Codepoints. Ein gültiger Kontoname mit 41 bis 60 Zeichen außerhalb der BMP
-- belegt mehr als 80 UTF-16-Einheiten; 0010 hat den verknüpften Kontakt gekürzt, users.name aber nicht.
-- D-05: Der Kontaktname wird in users.name gespiegelt, also den (gekürzten) Kontaktnamen übernehmen.
-- Die Längenbedingung hält den Check auf users.name ein; ein Kontaktname außerhalb davon bleibt unberührt.
update users u
   set name = c.name
  from contacts c
 where u.contact_id = c.id
   and u.name <> c.name
   and char_length(c.name) between 1 and 60;
