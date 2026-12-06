import {
    SlashCommandBuilder,
    PermissionFlagsBits,
    EmbedBuilder
} from 'discord.js';

const customCommands = new Map();

export default {
    data: new SlashCommandBuilder()
        .setName('command-create')
        .setDescription('Create a custom bot command')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addStringOption(option =>
            option.setName('name')
                .setDescription('Name of your new command')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('response')
                .setDescription('What the bot should say')
                .setRequired(true)
        )
        .addBooleanOption(option =>
            option.setName('embed')
                .setDescription('Send the response as an embed?')
                .setRequired(true)
        ),

    async execute(interaction) {
        const name = interaction.options.getString('name')
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, '');

        const response = interaction.options.getString('response');
        const useEmbed = interaction.options.getBoolean('embed');

        if (!name) {
            return interaction.reply({
                content: 'Please enter a valid command name.',
                ephemeral: true
            });
        }

        if (customCommands.has(name)) {
            return interaction.reply({
                content: 'That custom command already exists.',
                ephemeral: true
            });
        }

        customCommands.set(name, { response, useEmbed });

        const preview = useEmbed
            ? new EmbedBuilder()
                .setDescription(response)
                .setColor(0xE6A8D7)
            : null;

        await interaction.reply({
            content: `Created custom command **/${name}**!`,
            embeds: preview ? [preview] : [],
            ephemeral: true
        });
    }
};
